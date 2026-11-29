import { crearContenedor } from './contenedor.js';
import { iniciarApp } from './presentation/app.js';

const raiz = document.getElementById('app');

try {
  const contenedor = crearContenedor();
  await contenedor.sembrarSiVacio();
  await iniciarApp(raiz, contenedor);
} catch (error) {
  console.error(error);
  raiz.innerHTML = `<div class="fallo-arranque"><h1>No se pudo iniciar la aplicación</h1>
    <p>${error.name === 'ErrorPersistencia' ? error.message : 'Revisa que tu navegador permita guardar datos locales.'}</p></div>`;
}
