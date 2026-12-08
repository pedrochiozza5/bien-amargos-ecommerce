/** Pure, testable quiet-hour and device-delivery rules. Local times are IANA-timezone based. */
export type PushDeviceSettings={
  enabled:boolean;notifyOrders:boolean;notifyReviews:boolean;notifyStock:boolean;notifySystem:boolean;
  quietStart:string|null;quietEnd:string|null;timeZone:string;
};
export const defaultDeviceSettings:PushDeviceSettings={
  enabled:true,notifyOrders:true,notifyReviews:true,notifyStock:true,notifySystem:true,
  quietStart:null,quietEnd:null,timeZone:'America/Argentina/Buenos_Aires',
};
export function parseClock(value:string|null|undefined):number|null{
  if(value==null||value==='')return null;
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))return null;
  return Number(value.slice(0,2))*60+Number(value.slice(3,5));
}
export function validTimeZone(value:string):boolean{
  if(value.length>64||value.length<3)return false;
  try {new Intl.DateTimeFormat('en-US',{timeZone:value});return true;}catch{return false;}
}
export function localMinuteOfDay(date:Date,timeZone:string):number{
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const hour=Number(parts.find(p=>p.type==='hour')?.value),minute=Number(parts.find(p=>p.type==='minute')?.value);
  if(!Number.isInteger(hour)||!Number.isInteger(minute))throw new Error('Horario de dispositivo inválido');
  return (hour%24)*60+minute;
}
/** 0 if delivery is allowed. Positive seconds until quiet window ends, rounded to full minutes. */
export function quietDelaySeconds(date:Date,settings:Pick<PushDeviceSettings,'quietStart'|'quietEnd'|'timeZone'>,severity:string,eventType:string):number{
  if(severity==='critical'||eventType==='push.test')return 0;
  const start=parseClock(settings.quietStart),end=parseClock(settings.quietEnd);
  if(start==null||end==null||start===end)return 0;
  const now=localMinuteOfDay(date,validTimeZone(settings.timeZone)?settings.timeZone:'America/Argentina/Buenos_Aires');
  const quiet=start<end?now>=start&&now<end:now>=start||now<end;
  if(!quiet)return 0;
  const minutes=(end-now+1440)%1440;
  return Math.max(1,minutes)*60+60; // Buffer for minute-rounding and DST transitions.
}
export function deviceAllowsEvent(settings:Pick<PushDeviceSettings,'enabled'|'notifyOrders'|'notifyReviews'|'notifyStock'|'notifySystem'>,eventType:string):boolean{
  if(!settings.enabled)return false;
  if(eventType==='push.test')return true;
  if(eventType.startsWith('order.'))return settings.notifyOrders;
  if(eventType.startsWith('review.'))return settings.notifyReviews;
  if(eventType.startsWith('stock.'))return settings.notifyStock;
  return settings.notifySystem;
}
