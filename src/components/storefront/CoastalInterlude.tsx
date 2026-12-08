import { ArrowUpRight, Globe2 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';

/** Community map feature exclusive to Bien Amargos. The Yerbados home omits this section. */
export function CoastalInterlude() {
  const reduced = useReducedMotion();

  return <section className="coastal-interlude" aria-label="Materos por el mundo">
    <motion.div
      initial={reduced ? false : { opacity: .9, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: .25 }}
      transition={{ duration: reduced ? 0 : .48, ease: [0.22, 1, 0.36, 1] }}
      className="coastal-interlude__inner"
    >
      <div className="coastal-interlude__eyebrow"><Globe2 size={14} aria-hidden="true"/> Nuestra comunidad</div>
      <h2><Link to="/materos-por-el-mundo" className="rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">Materos por el mundo</Link></h2>
      <div className="coastal-interlude__lower">
        <p>Conocé los lugares donde nuestra comunidad comparte la ronda.</p>
        <Link to="/materos-por-el-mundo" className="coastal-interlude__link">
          Explorar el mapa <ArrowUpRight size={16} aria-hidden="true"/>
        </Link>
      </div>
    </motion.div>
  </section>;
}
