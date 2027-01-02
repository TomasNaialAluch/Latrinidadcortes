// En las apps instaladas el PDF no se baja: Android pregunta por dónde mandarlo. Acá se deja anotado para quién es, así el mail
// ya sale con la dirección, el asunto y el texto. En la página no se usa.
export const EN_APP = import.meta.env.VITE_APP_INSTALADA === '1';

let pendiente = null;
export const prepararEnvio = (datos) => { pendiente = datos; };
export const tomarEnvio = () => { const d = pendiente; pendiente = null; return d; };
