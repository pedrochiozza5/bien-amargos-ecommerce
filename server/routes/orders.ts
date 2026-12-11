import { recordNotification } from '../lib/notificationEvents.js';
import { createReviewInvitation } from '../lib/reviewInvitations.js';
import type { FastifyPluginAsync } from 'fastify';
import type { PoolConnection } from 'mysql2/promise';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { pool } from '../db.js';
import { DELIVERY_ZONES_KEY, parsePickupZones, validDestination, isPickupOnly } from '../lib/deliveryZones.js';
import { makeWhatsappMessage } from '../orderMessage.js';
import {
  activateV30CompatibilityFallback,
  isV30CompatibilityFallbackActive,
  resolvePromotion,
} from '../lib/marketing.js';

const checkoutSchema = z.object({
  // V4.2: fail closed until verified payment providers and reservation handling are wired.
  paymentMethod: z.enum(['whatsapp', 'transfer', 'mercadopago']).default('whatsapp'),
  customerName: z.string().trim().min(2).max(160),
  customerPhone: z.string().trim().max(60).refine(value => { const digits = value.replace(/\D/g, ''); return digits.length >= 8 && digits.length <= 15; }, 'Ingresá un WhatsApp válido.'),
  customerEmail: z.string().trim().email().max(190).optional().or(z.literal('')),
  deliveryType: z.enum(['shipping', 'pickup']),
  destination: z.object({ province: z.string().trim().max(100), locality: z.string().trim().max(100), postalCode: z.string().trim().max(8) }).optional(),
  address: z.string().trim().max(500).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  items: z.array(z.object({ productId: z.number().int().positive(), variantId: z.number().int().positive().optional(), qty: z.number().int().min(1).max(30) })).min(1).max(50),
});

type OrderItemSnapshot = {
  orderId: number;
  productId: number;
  variantId: number | null;
  brandId: string;
  productName: string;
  sku: string;
  variantName: string | null;
  variantValue: string | null;
  variantSku: string | null;
  imageUrl: string | null;
  baseUnitPrice: number;
  unitPrice: number;
  promotionId: number | null;
  promotionName: string | null;
  discountAmount: number;
  promotionSnapshot: string | null;
  qty: number;
  lineTotal: number;
};

/**
 * Preserve the sale path during the short interval where application V3 is
 * live but the database is still V2. The fallback drops only V3 audit fields;
 * it never changes the server-derived price or stock reservation.
 */
async function insertOrderItemWithCompatibilityFallback(conn: PoolConnection, item: OrderItemSnapshot) {
  const legacyInsert = () => conn.query(
    `INSERT INTO order_items (order_id, product_id, variant_id, brand_id, product_name, sku, variant_name, variant_value, variant_sku, image_url, unit_price, qty, line_total)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [item.orderId, item.productId, item.variantId, item.brandId, item.productName, item.sku, item.variantName, item.variantValue, item.variantSku, item.imageUrl, item.unitPrice, item.qty, item.lineTotal],
  );
  if (isV30CompatibilityFallbackActive()) return legacyInsert();
  try {
    return await conn.query(
      `INSERT INTO order_items (order_id, product_id, variant_id, brand_id, product_name, sku, variant_name, variant_value, variant_sku, image_url, base_unit_price, unit_price, promotion_id, promotion_name, discount_amount, promotion_snapshot, qty, line_total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [item.orderId, item.productId, item.variantId, item.brandId, item.productName, item.sku, item.variantName, item.variantValue, item.variantSku, item.imageUrl, item.baseUnitPrice, item.unitPrice, item.promotionId, item.promotionName, item.discountAmount, item.promotionSnapshot, item.qty, item.lineTotal],
    );
  } catch (error) {
    if (activateV30CompatibilityFallback(error)) return legacyInsert();
    throw error;
  }
}

async function updateOrderTotalsWithCompatibilityFallback(
  conn: PoolConnection,
  orderId: number,
  subtotal: number,
  discountTotal: number,
  shippingCost: number,
  total: number,
) {
  const legacyUpdate = () => conn.query(
    'UPDATE orders SET subtotal=?, shipping_cost=?, total=? WHERE id=?',
    [subtotal, shippingCost, total, orderId],
  );
  if (isV30CompatibilityFallbackActive()) return legacyUpdate();
  try {
    return await conn.query(
      'UPDATE orders SET subtotal=?, discount_total=?, shipping_cost=?, total=? WHERE id=?',
      [subtotal, discountTotal, shippingCost, total, orderId],
    );
  } catch (error) {
    if (activateV30CompatibilityFallback(error)) return legacyUpdate();
    throw error;
  }
}

export async function restoreStockForOrder(orderId: number, reason: 'cancel_restore' | 'expire_restore', actorAdminId: number | null = null) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [orders] = await conn.query<any[]>('SELECT id, status FROM orders WHERE id = ? FOR UPDATE', [orderId]);
    if (!orders.length) throw new Error('Pedido inexistente');
    if (['cancelled', 'expired'].includes(orders[0].status)) { await conn.rollback(); return false; }

    const [items] = await conn.query<any[]>(
      `SELECT product_id AS productId, variant_id AS variantId, SUM(qty) AS qty
       FROM order_items WHERE order_id = ? AND product_id IS NOT NULL GROUP BY product_id, variant_id`, [orderId],
    );

    for (const item of items) {
      if (item.variantId) {
        const [variants] = await conn.query<any[]>('SELECT id, stock_qty AS stockQty, track_stock AS trackStock FROM product_variants WHERE id=? AND product_id=? FOR UPDATE', [item.variantId, item.productId]);
        const variant = variants[0];
        if (!variant || !variant.trackStock) continue;
        const next = Number(variant.stockQty) + Number(item.qty);
        await conn.query('UPDATE product_variants SET stock_qty=? WHERE id=?', [next, item.variantId]);
        await conn.query(`INSERT INTO stock_movements (product_id, variant_id, order_id, delta, balance_after, reason, note, actor_admin_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [item.productId, item.variantId, orderId, Number(item.qty), next, reason, reason === 'expire_restore' ? 'Reserva vencida' : 'Pedido cancelado', actorAdminId]);
      } else {
        const [products] = await conn.query<any[]>('SELECT id, stock_qty AS stockQty, track_stock AS trackStock FROM products WHERE id=? FOR UPDATE', [item.productId]);
        const product = products[0];
        if (!product || !product.trackStock) continue;
        const next = Number(product.stockQty) + Number(item.qty);
        await conn.query('UPDATE products SET stock_qty=? WHERE id=?', [next, item.productId]);
        await conn.query(`INSERT INTO stock_movements (product_id, order_id, delta, balance_after, reason, note, actor_admin_id) VALUES (?, ?, ?, ?, ?, ?, ?)`, [item.productId, orderId, Number(item.qty), next, reason, reason === 'expire_restore' ? 'Reserva vencida' : 'Pedido cancelado', actorAdminId]);
      }
    }

    await conn.query('UPDATE orders SET status=? WHERE id=?', [reason === 'expire_restore' ? 'expired' : 'cancelled', orderId]);
    await conn.commit();
    return true;
  } catch (error) { await conn.rollback(); throw error; } finally { conn.release(); }
}

export const orderRoutes: FastifyPluginAsync = async (app) => {
  app.get('/api/delivery-zones', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const [[setting]] = await pool.query<any[]>('SELECT setting_value AS value FROM site_settings WHERE setting_key=?', [DELIVERY_ZONES_KEY]);
    return { pickupOnly: parsePickupZones(setting?.value) };
  });
  // Limit automated stock reservations without limiting browsing the catalog.
  app.post('/api/orders', { config: { rateLimit: { max: 6, timeWindow: '1 minute' } } }, async (request, reply) => {
    const parsed = checkoutSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Revisá los datos del pedido.', details: parsed.error.flatten() });
    const input = parsed.data;
    if (input.paymentMethod !== 'whatsapp') return reply.code(409).send({ error: 'Este medio de pago todavía no está habilitado. Podés coordinar por WhatsApp.' });
    if (input.deliveryType === 'shipping' && !input.address?.trim()) return reply.code(400).send({ error: 'Ingresá una dirección para el envío.' });

    if (input.destination && !validDestination(input.destination)) return reply.code(400).send({ error: 'Revisá provincia, localidad y código postal.' });
    if (input.deliveryType === 'shipping' && !input.destination) return reply.code(400).send({ error: 'Indicá provincia, localidad y código postal para el envío.' });
    const destinationLabel = input.destination ? [input.destination.locality, input.destination.province, 'CP ' + input.destination.postalCode].join(', ') : '';
    const deliveryAddress = input.deliveryType === 'shipping' ? [input.address, destinationLabel].filter(Boolean).join(' — ') : destinationLabel || null;
    if (deliveryAddress && deliveryAddress.length > 500) return reply.code(400).send({ error: 'La dirección completa es demasiado larga.' });
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      if (input.deliveryType === 'shipping' && input.destination) {
        const [[zoneSetting]] = await conn.query<any[]>('SELECT setting_value AS value FROM site_settings WHERE setting_key=? FOR UPDATE', [DELIVERY_ZONES_KEY]);
        const zones = parsePickupZones(zoneSetting?.value);
        if (isPickupOnly(input.destination, zones)) {
          await conn.rollback();
          return reply.code(409).send({ error: 'En tu localidad trabajamos exclusivamente con retiro coordinado.' });
        }
      }
      const [[storeSetting]] = await conn.query<any[]>("SELECT setting_value AS value FROM site_settings WHERE setting_key='store_status' LIMIT 1");
      if (storeSetting?.value === 'closed') {
        await conn.rollback();
        return reply.code(409).send({ error: 'La tienda está pausada por el momento. Podés volver a intentar más tarde.' });
      }
      const [[reservationSetting]] = await conn.query<any[]>("SELECT setting_value AS value FROM site_settings WHERE setting_key='reservation_minutes' LIMIT 1");
      const reservationMinutes = Math.max(Number(reservationSetting?.value || process.env.STOCK_RESERVATION_MINUTES || 30), 5);
      const code = `RND-${new Date().toISOString().slice(2,10).replaceAll('-','')}-${nanoid(5).toUpperCase()}`;
      const reservedUntil = new Date(Date.now() + reservationMinutes * 60_000);
      const [insertOrder] = await conn.query<any>(`INSERT INTO orders (code, customer_name, customer_phone, customer_email, delivery_type, address, notes, reserved_until) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [code, input.customerName, input.customerPhone, input.customerEmail || null, input.deliveryType, deliveryAddress, input.notes || null, reservedUntil]);
      const orderId = Number(insertOrder.insertId);
      await conn.query('INSERT INTO order_events (order_id,from_status,to_status,note) VALUES (?,NULL,?,?)',[orderId,'pending','Pedido creado']);
      let subtotal = 0;
      let discountTotal = 0;
      const finalItems: any[] = [];

      for (const item of input.items) {
        const [products] = await conn.query<any[]>(`SELECT id, brand_id AS brandId, category_id AS categoryId, name, sku, price, stock_qty AS stockQty, track_stock AS trackStock, active, image_url AS imageUrl FROM products WHERE id=? FOR UPDATE`, [item.productId]);
        const product = products[0];
        if (!product || !product.active) throw new Error('Uno de los productos ya no está disponible.');
        const [[variantCount]] = await conn.query<any[]>('SELECT COUNT(*) AS total FROM product_variants WHERE product_id=? AND archived=0', [product.id]);

        let variant: any = null;
        if (Number(variantCount.total) > 0) {
          if (!item.variantId) throw new Error(`Elegí una variante de ${product.name}.`);
          const [variants] = await conn.query<any[]>(`SELECT id, name, value, sku, price, stock_qty AS stockQty, track_stock AS trackStock, active, image_url AS imageUrl FROM product_variants WHERE id=? AND product_id=? AND archived=0 FOR UPDATE`, [item.variantId, product.id]);
          variant = variants[0];
          if (!variant || !variant.active) throw new Error(`La variante elegida de ${product.name} ya no está disponible.`);
          if (variant.trackStock && Number(variant.stockQty) < item.qty) throw new Error(`No hay stock suficiente de ${product.name} · ${variant.value}. Disponible: ${variant.stockQty}.`);
        } else if (product.trackStock && Number(product.stockQty) < item.qty) {
          throw new Error(`No hay stock suficiente de ${product.name}. Disponible: ${product.stockQty}.`);
        }

        const baseUnitPrice = Number(variant?.price ?? product.price);
        // Re-evaluate the campaign rules inside the checkout transaction. A
        // cart may have been open for hours; no client-provided amount is used.
        const quote = await resolvePromotion(conn, {
          productId: Number(product.id), variantId: variant?.id || null, categoryId: product.categoryId || null,
          brandId: String(product.brandId), basePrice: baseUnitPrice,
        });
        const unitPrice = quote.finalPrice;
        const lineTotal = unitPrice * item.qty;
        const imageUrl = variant?.imageUrl || product.imageUrl || null;
        subtotal += lineTotal;
        discountTotal += quote.discount * item.qty;
        finalItems.push({ productName: product.name, brandId: product.brandId, variantValue: variant?.value || null, qty: item.qty, lineTotal });
        await insertOrderItemWithCompatibilityFallback(conn, {
          orderId, productId: product.id, variantId: variant?.id || null,
          brandId: product.brandId, productName: product.name, sku: product.sku,
          variantName: variant?.name || null, variantValue: variant?.value || null,
          variantSku: variant?.sku || null, imageUrl, baseUnitPrice, unitPrice,
          promotionId: quote.promotionId, promotionName: quote.promotionName,
          discountAmount: quote.discount * item.qty,
          promotionSnapshot: quote.applied.length ? JSON.stringify(quote.applied) : null,
          qty: item.qty, lineTotal,
        });

        if (variant?.trackStock) {
          const next = Number(variant.stockQty) - item.qty;
          if (next < 0) throw new Error(`No hay stock suficiente de ${product.name} · ${variant.value}.`);
          await conn.query('UPDATE product_variants SET stock_qty=? WHERE id=?', [next, variant.id]);
          const [[limits]]=await conn.query<any[]>('SELECT low_stock_threshold thresholdQty FROM product_variants WHERE id=?',[variant.id]);
          if((Number(variant.stockQty)>Number(limits?.thresholdQty||0)&&next<=Number(limits?.thresholdQty||0))||(Number(variant.stockQty)>0&&next===0)){
            await recordNotification(conn,{type:'stock.low',severity:next===0?'critical':'warning',brandId:product.brandId,
              title:next===0?'Producto agotado':'Stock bajo',body:`${product.name} · ${variant.value}: quedan ${next} unidades.`,
              href:'/admin/stock?low=1',dedupeKey:`stock:order:${orderId}:variant:${variant.id}`,entityType:'product',entityId:product.id},request.log);
          }
          await conn.query(`INSERT INTO stock_movements (product_id, variant_id, order_id, delta, balance_after, reason, note) VALUES (?, ?, ?, ?, ?, 'sale_reservation', 'Reserva automática al crear pedido')`, [product.id, variant.id, orderId, -item.qty, next]);
        } else if (!variant && product.trackStock) {
          const next = Number(product.stockQty) - item.qty;
          if (next < 0) throw new Error(`No hay stock suficiente de ${product.name}.`);
          await conn.query('UPDATE products SET stock_qty=? WHERE id=?', [next, product.id]);
          const [[limits]]=await conn.query<any[]>('SELECT low_stock_threshold thresholdQty FROM products WHERE id=?',[product.id]);
          if((Number(product.stockQty)>Number(limits?.thresholdQty||0)&&next<=Number(limits?.thresholdQty||0))||(Number(product.stockQty)>0&&next===0)){
            await recordNotification(conn,{type:'stock.low',severity:next===0?'critical':'warning',brandId:product.brandId,
              title:next===0?'Producto agotado':'Stock bajo',body:`${product.name}: quedan ${next} unidades.`,
              href:'/admin/stock?low=1',dedupeKey:`stock:order:${orderId}:product:${product.id}`,entityType:'product',entityId:product.id},request.log);
          }
          await conn.query(`INSERT INTO stock_movements (product_id, order_id, delta, balance_after, reason, note) VALUES (?, ?, ?, ?, 'sale_reservation', 'Reserva automática al crear pedido')`, [product.id, orderId, -item.qty, next]);
        }
      }

      const shippingCost = 0; const total = subtotal + shippingCost;
      await updateOrderTotalsWithCompatibilityFallback(conn, orderId, subtotal, discountTotal, shippingCost, total);
      // Resolve WhatsApp settings before committing: an error after COMMIT must never
      // appear to the buyer as a failed order, otherwise a retry can duplicate it.
      const [[whatsappSetting]] = await conn.query<any[]>("SELECT setting_value AS value FROM site_settings WHERE setting_key='order_whatsapp' LIMIT 1");
      const phone = String(whatsappSetting?.value || process.env.ORDER_WHATSAPP || '5492257410476').replace(/\D/g, '');
      if (phone.length < 8 || phone.length > 15) throw new Error('El número de WhatsApp de la tienda no está configurado correctamente.');
      const order = { id: orderId, code, customerName: input.customerName, customerPhone: input.customerPhone, deliveryType: input.deliveryType, address: deliveryAddress, notes: input.notes, total, reservedUntil };
      const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(makeWhatsappMessage(order, finalItems))}`;
      // Insert the event inside the SAME transaction as the order; no phantom alerts.
      const amounts=new Map<string,number>();
      for(const item of finalItems) amounts.set(String(item.brandId),(amounts.get(String(item.brandId))||0)+Number(item.lineTotal));
      for(const [brandId,amount] of amounts){
        const label=brandId==='amargos'?'Bien Amargos':'Bien Yerbados';
        await recordNotification(conn,{type:'order.new',severity:'success',brandId:brandId as 'amargos'|'enyerbados',
          title:`Nuevo pedido ${code}`,body:`${label} · Pedido registrado por $${Math.round(amount).toLocaleString('es-AR')}. Revisá WhatsApp antes de confirmarlo.`,
          href:`/admin/pedidos?search=${encodeURIComponent(code)}`,dedupeKey:`order:${orderId}:${brandId}`,entityType:'order',entityId:orderId},request.log);
      }
      await conn.commit();
      let reviewToken:string|undefined;
      try { reviewToken=await createReviewInvitation(orderId,'checkout',conn); } catch (error) { request.log.warn({err:error},'No se pudo crear invitación de reseña; pedido conservado'); }
      return reply.header('Cache-Control','no-store').code(201).send({ order, whatsappUrl, reviewToken });
    } catch (error: any) {
      await conn.rollback();
      return reply.code(409).send({ error: error?.message || 'No se pudo crear el pedido.' });
    } finally { conn.release(); }
  });
};
