/* =========================================================
   CONFIGURADOR «CREA TU MARCA» — AJUSTES
   ---------------------------------------------------------
   Este es el ÚNICO archivo que hay que tocar para cambiar
   opciones, medidas, colores, pedidos mínimos o cafés.
   No hace falta saber programar: cambia solo los textos
   entre comillas y los números. No borres comas ni llaves.

   ⚠ Todo lo marcado con  // REVISAR  son valores provisionales
     que debe confirmar Antonio / el tostadero.
   ========================================================= */
window.MSC_CONFIG = {

  /* --- Datos de contacto y promesa ------------------------ */
  email: 'hello@spainspecialtycoffee.com',
  plazoRespuesta: '12 horas',                 // REVISAR
  paginaGracias: 'gracias-marca.html',

  /* --- 1. Tipos de bolsa ------------------------------------
     medidas: ancho × alto de la cara frontal en mm y fondo
     (fuelle) en mm, por formato. Son medidas aproximadas.   */
  tipos: [
    {
      id: 'doypack',
      nombre: 'Doypack',
      descripcion: 'Bolsa de pie con base redonda. La más popular para café.',
      extras: ['valvula', 'zip'],
      medidas: {                                // REVISAR
        '250':  { ancho: 140, alto: 220, fondo: 80 },
        '500':  { ancho: 160, alto: 260, fondo: 90 },
        '1000': { ancho: 200, alto: 320, fondo: 110 }
      }
    },
    {
      id: 'fondo-plano',
      nombre: 'Fondo plano',
      descripcion: 'Forma de caja, muy estable en el estante. Aspecto premium.',
      extras: ['valvula', 'zip'],
      medidas: {                                // REVISAR
        '250':  { ancho: 90,  alto: 210, fondo: 60 },
        '500':  { ancho: 110, alto: 250, fondo: 70 },
        '1000': { ancho: 130, alto: 300, fondo: 90 }
      }
    },
    {
      id: 'fuelle',
      nombre: 'Fuelle lateral',
      descripcion: 'La bolsa clásica de cafetería, con cierre de lengüeta metálica.',
      extras: ['valvula', 'lengueta'],
      medidas: {                                // REVISAR
        '250':  { ancho: 85,  alto: 230, fondo: 55 },
        '500':  { ancho: 105, alto: 280, fondo: 65 },
        '1000': { ancho: 130, alto: 340, fondo: 85 }
      }
    }
  ],

  extras: {
    valvula:  { nombre: 'Válvula desgasificadora', ayuda: 'Deja salir el CO₂ del café recién tostado sin que entre aire. Recomendada.' },
    zip:      { nombre: 'Cierre zip', ayuda: 'Se vuelve a cerrar después de abrir.' },
    lengueta: { nombre: 'Cierre de lengüeta (tin-tie)', ayuda: 'Tira metálica para enrollar y cerrar la bolsa.' }
  },

  /* --- 2. Formatos (gramos) -------------------------------- */
  formatos: [
    { id: '250',  nombre: '250 g', kg: 0.25 },
    { id: '500',  nombre: '500 g', kg: 0.5 },
    { id: '1000', nombre: '1 kg',  kg: 1 }
  ],

  /* --- 3. Colores de bolsa ---------------------------------
     tipos: en qué bolsas está disponible cada color.        */
  colores: [
    { id: 'kraft',       nombre: 'Kraft natural',  base: '#BB9A7A', textura: 'kraft', tipos: ['doypack', 'fondo-plano', 'fuelle'] },
    { id: 'kraft-blanco',nombre: 'Kraft blanco',   base: '#EEE8DD', textura: 'kraft', tipos: ['doypack', 'fondo-plano', 'fuelle'] },
    { id: 'negro',       nombre: 'Negro mate',     base: '#2B2725', textura: 'mate',  tipos: ['doypack', 'fondo-plano', 'fuelle'] },
    { id: 'blanco',      nombre: 'Blanco mate',    base: '#F3F1EC', textura: 'mate',  tipos: ['doypack', 'fondo-plano', 'fuelle'] },
    { id: 'plata',       nombre: 'Metalizado plata', base: '#C9CED2', textura: 'metal', tipos: ['doypack', 'fondo-plano'] },   // REVISAR
    { id: 'oro',         nombre: 'Metalizado oro',   base: '#C8AB6C', textura: 'metal', tipos: ['doypack', 'fondo-plano'] }    // REVISAR
  ],

  /* --- 4. Etiquetas ---------------------------------------- */
  etiquetas: {
    formas: [
      { id: 'rect',   nombre: 'Rectangular', medidas: [[100, 60], [120, 40], [80, 50], [120, 80]] },
      { id: 'square', nombre: 'Cuadrada',    medidas: [[60, 60], [80, 80], [100, 100]] },
      { id: 'round',  nombre: 'Redonda',     medidas: [[50, 50], [70, 70], [90, 90]] }
    ],
    personalizada: { min: 30, max: 160 },     // mm, para la medida a medida
    papeles: [
      { id: 'blanco',      nombre: 'Blanco mate', base: '#FBFAF7' },
      { id: 'kraft',       nombre: 'Kraft',       base: '#C9A47A' },
      { id: 'transparente',nombre: 'Transparente', base: null },
      { id: 'plata',       nombre: 'Plata metalizada', base: '#D3D7DA' }
    ]
  },

  /* --- 5. Diseño de la etiqueta ---------------------------- */
  plantillas: [
    { id: 'minimal', nombre: 'Minimal' },
    { id: 'linea',   nombre: 'Línea' },
    { id: 'clasica', nombre: 'Clásica' },
    { id: 'bold',    nombre: 'Bloque' },
    { id: 'ficha',   nombre: 'Ficha de cata' }
  ],
  acabados: [                                    // REVISAR
    { id: 'mate',   nombre: 'Mate' },
    { id: 'brillo', nombre: 'Brillo' }
  ],
  fuentes: [
    { id: 'serif',     nombre: 'Clásica',    css: "'Ibarra Real Nova', Georgia, serif",                 peso: '700' },
    { id: 'sans',      nombre: 'Moderna',    css: "'Overpass', 'Helvetica Neue', Arial, sans-serif",    peso: '700' },
    { id: 'elegante',  nombre: 'Elegante',   css: "'Playfair Display', Georgia, serif",                 peso: '700' },
    { id: 'manuscrita',nombre: 'Manuscrita', css: "'Caveat', 'Segoe Script', cursive",                  peso: '700' }
  ],

  /* Si el cliente NO sube logo, dibujamos uno provisional con su nombre */
  estilosMarca: [
    { id: 'monograma', nombre: 'Monograma' },
    { id: 'sello',     nombre: 'Sello redondo' },
    { id: 'nombre',    nombre: 'Solo el nombre' }
  ],

  /* Paletas para proponer diseños cuando no hay logo (se elige una según el nombre) */
  paletasSinLogo: ['#A3132B', '#2F4A3A', '#1F3550', '#B5523B', '#B8913E', '#5B3A6B', '#231915'],

  /* Frases cortas que proponemos (el cliente puede escribir la suya) */
  lemas: ['Café de especialidad', 'Recién tostado', 'Blend de la casa', 'Origen único', 'Tostado artesanal', 'Para empezar bien el día'],

  /* Fondos de la vista previa */
  escenas: [
    { id: 'estudio', nombre: 'Estudio' },
    { id: 'barra',   nombre: 'Barra' },
    { id: 'noche',   nombre: 'Noche' }
  ],

  /* Marcas inventadas que pasan por la portada mientras nadie toca nada */
  ejemplos: [
    { nombre: 'Bruma',    lema: 'Café de barrio',      tipo: 'fondo-plano', color: 'negro',        papel: 'blanco', fondo: 'crema',   texto: 'cereza', plantilla: 'clasica', fuente: 'elegante',   forma: 'square', medida: '80x80',  marca: 'monograma' },
    { nombre: 'La Oliva', lema: 'Pastelería y café',   tipo: 'doypack',     color: 'kraft',        papel: 'blanco', fondo: 'papel',   texto: '#2F4A3A', plantilla: 'bold',   fuente: 'serif',      forma: 'rect',   medida: '100x60', marca: 'monograma' },
    { nombre: 'Norte',    lema: 'Tostado para llevar', tipo: 'fuelle',      color: 'kraft-blanco', papel: 'kraft',  fondo: 'papel',   texto: 'tinta',  plantilla: 'clasica', fuente: 'sans',       forma: 'round',  medida: '70x70',  marca: 'sello' }
  ],

  /* Ideas con IA (Claude). Apagado por defecto: ver LEEME antes de activarlo. */
  ia: { activo: false, endpoint: '/.netlify/functions/ideas-marca' },
  coloresFondo: [
    { id: 'papel',  nombre: 'Color del papel', valor: null },
    { id: 'crema',  nombre: 'Crema',        valor: '#F1ECE6' },
    { id: 'negro',  nombre: 'Negro',        valor: '#1E1A18' },
    { id: 'cereza', nombre: 'Rojo cereza',  valor: '#A3132B' },
    { id: 'verde',  nombre: 'Verde bosque', valor: '#2F4A3A' },
    { id: 'azul',   nombre: 'Azul marino',  valor: '#1F3550' }
  ],
  coloresTexto: [
    { id: 'tinta',  nombre: 'Negro',  valor: '#231915' },
    { id: 'blanco', nombre: 'Blanco', valor: '#FFFFFF' },
    { id: 'oro',    nombre: 'Dorado', valor: '#B8913E' },
    { id: 'cereza', nombre: 'Rojo',   valor: '#A3132B' }
  ],
  logo: {
    tiposPermitidos: ['image/png', 'image/jpeg', 'image/webp'],
    maxMB: 5
  },

  /* --- 6. Café ---------------------------------------------
     Son los seis cafés de la tienda, sin su nombre comercial:
     el cliente elige por sabor y ve solo el país.
     composicion: lo que dice la etiqueta legal (null = no se indica).
     perfil: acidez, dulzor, cuerpo e intensidad, de 1 a 5.   */
  cafes: [
    { id: 'chocolate-avellana', nombre: 'Chocolate y avellana', origen: 'Colombia',  pais: 'Colombia',  notas: ['Chocolate', 'Avellana', 'Caña de azúcar'], perfil: { acidez: 3, dulzor: 4, cuerpo: 3, intensidad: 3 }, usos: ['espresso', 'leche', 'filtro', 'venta'], sabor: ['chocolate', 'suave'], composicion: '100 % arábica' },
    { id: 'cacao-manzana',      nombre: 'Cacao y manzana roja', origen: 'Guatemala', pais: 'Guatemala', notas: ['Almendra', 'Cacao', 'Manzana roja'],       perfil: { acidez: 2, dulzor: 3, cuerpo: 3, intensidad: 3 }, usos: ['filtro', 'espresso', 'venta'],          sabor: ['suave', 'chocolate'], composicion: '100 % arábica' },
    { id: 'frutal-cuerpo',      nombre: 'Frutal con cuerpo',    origen: 'India',     pais: 'India',     notas: ['Banana madura', 'Uva', 'Macadamia'],        perfil: { acidez: 3, dulzor: 4, cuerpo: 4, intensidad: 3 }, usos: ['filtro', 'espresso'],                   sabor: ['frutal'],             composicion: '100 % arábica' },
    { id: 'frutal-vivo',        nombre: 'Frutal y vivo',        origen: 'Colombia',  pais: 'Colombia',  notas: ['Caramelo', 'Fresa', 'Mandarina'],           perfil: { acidez: 4, dulzor: 4, cuerpo: 2, intensidad: 2 }, usos: ['filtro'],                               sabor: ['frutal'],             composicion: null, eco: true },
    { id: 'intenso-clasico',    nombre: 'Intenso y clásico',    origen: 'Colombia e India', pais: 'Blend', notas: ['Chocolate negro', 'Especias', 'Malta tostada'], perfil: { acidez: 1, dulzor: 2, cuerpo: 5, intensidad: 5 }, usos: ['espresso', 'leche'],               sabor: ['intenso', 'chocolate'], composicion: '80 % arábica, 20 % robusta' },
    { id: 'descafeinado',       nombre: 'Descafeinado dulce',   origen: 'Colombia',  pais: 'Colombia',  notas: ['Frutas dulces', 'Chocolate', 'Almendra'],   perfil: { acidez: 3, dulzor: 4, cuerpo: 3, intensidad: 2 }, usos: ['espresso', 'leche', 'filtro', 'venta'], sabor: ['suave', 'chocolate'], composicion: '100 % arábica', descafeinado: true },
    { id: 'asesoria',           nombre: 'Ayudadme a elegir',    origen: 'Origen a elegir', pais: '',    notas: ['Lo elegimos', 'con una cata', 'de muestras'], perfil: { acidez: 0, dulzor: 0, cuerpo: 0, intensidad: 0 }, usos: [], sabor: [], composicion: null, asesoria: true }
  ],
  usos: [
    { id: 'espresso', nombre: 'Espresso solo' },
    { id: 'leche',    nombre: 'Con leche' },
    { id: 'filtro',   nombre: 'Filtro' },
    { id: 'venta',    nombre: 'Vender en bolsa' }
  ],
  sabores: [
    { id: 'chocolate', nombre: 'Chocolate y frutos secos' },
    { id: 'frutal',    nombre: 'Frutal y vivo' },
    { id: 'intenso',   nombre: 'Intenso' },
    { id: 'suave',     nombre: 'Suave, gusta a todos' }
  ],
  tuestes: [
    { id: 'claro',  nombre: 'Claro',  uso: 'Filtro y métodos manuales' },
    { id: 'medio',  nombre: 'Medio',  uso: 'Para todo: espresso y filtro' },
    { id: 'oscuro', nombre: 'Oscuro', uso: 'Espresso y con leche' }
  ],
  moliendas: [
    { id: 'grano',    nombre: 'En grano',            denominacion: 'Café de tueste natural en grano' },
    { id: 'espresso', nombre: 'Molido para espresso', denominacion: 'Café molido de tueste natural' },
    { id: 'filtro',   nombre: 'Molido para filtro',  denominacion: 'Café molido de tueste natural' },
    { id: 'moka',     nombre: 'Molido para moka',    denominacion: 'Café molido de tueste natural' }
  ],

  /* --- 7. Cantidades ---------------------------------------
     pedidoMinimo: bolsas mínimas POR FORMATO (si se pide).  */
  pedidoMinimo: { '250': 50, '500': 30, '1000': 20 },   // REVISAR
  frecuencias: [
    { id: 'unico',     nombre: 'Pedido único', factorMes: 0 },
    { id: 'mensual',   nombre: 'Cada mes',     factorMes: 1 },
    { id: 'quincenal', nombre: 'Cada 15 días', factorMes: 2 },
    { id: 'semanal',   nombre: 'Cada semana',  factorMes: 4.33 }
  ],

  /* --- Formulario final ------------------------------------ */
  tiposNegocio: ['Cafetería', 'Pastelería o panadería', 'Restaurante', 'Hotel', 'Oficina o empresa', 'Tienda o supermercado', 'Marca nueva de café', 'Otro'],
  plazos: ['Lo antes posible', 'Este mes', 'En 1 a 3 meses', 'Solo estoy explorando']
};
