// Lo primero que se ve: pocas cosas para elegir y las charlas que quedaron abiertas.
import { useState } from 'react';
import { direccionMiReparto } from 'mireparto-react/src/compartido/gerente.js';
import { comoQuedo, tituloDe, vacia } from './charlas';
import { OTRAS, PRINCIPALES } from './tareas';

const DE_A = 4;

const Inicio = ({ charlas, masCosas, alElegir, alMasCosas, alAbrir, alCerrar, alSalir }) => {
  const [cuantas, setCuantas] = useState(DE_A);
  const abiertas = charlas.filter((c) => !vacia(c)).sort((a, b) => b.actualizada - a.actualizada);
  return (
    <main className="celu__pantalla">
      <h1 className="celu__pregunta">{masCosas ? 'Más cosas' : '¿Qué querés hacer?'}</h1>
      <div className="celu__opciones">
        {(masCosas ? OTRAS : PRINCIPALES).map((t) => <button key={t.id} type="button" className="celu__opcion" onClick={() => alElegir(t)}>{t.titulo}</button>)}
        {!masCosas && <button type="button" className="celu__opcion celu__opcion--mas" onClick={alMasCosas}>Más cosas</button>}
      </div>
      {!masCosas && abiertas.length > 0 && (
        <section className="celu__abiertas" aria-label="Lo que dejaste abierto">
          <h2>Lo que dejaste abierto</h2>
          {abiertas.slice(0, cuantas).map((c) => {
            const como = comoQuedo(c);
            return (
              <div key={c.id} className="celu__fila">
                <button type="button" className={`celu__charla celu__charla--${como.clave}`} onClick={() => alAbrir(c.id)}>{tituloDe(c)}{como.texto && <span>{como.texto}</span>}</button>
                <button type="button" className="celu__cerrar" aria-label={`Cerrar ${tituloDe(c)}`} onClick={() => alCerrar(c)}>Cerrar</button>
              </div>
            );
          })}
          {abiertas.length > cuantas && <button type="button" className="celu__segundo" onClick={() => setCuantas(cuantas + DE_A)}>Ver más (quedan {abiertas.length - cuantas})</button>}
        </section>
      )}
      {masCosas && <a className="celu__salir celu__completo" href={direccionMiReparto()} target="_blank" rel="noopener noreferrer">Abrir Mi Reparto completo</a>}
      {masCosas && alSalir && <button type="button" className="celu__salir" onClick={alSalir}>Salir de mi cuenta</button>}
    </main>
  );
};
export default Inicio;
