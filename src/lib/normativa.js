// Contenido tomado de los documentos del banco de sangre. Cada ficha indica su fuente y página.
export const LINEAMIENTO = {
  sigla: 'Lineamiento INS',
  titulo: 'Lineamiento Nacional de colecta de sangre en puestos móviles',
  detalle: 'Instituto Nacional de Salud · N.º 08, diciembre de 2019',
  pdf: 'docs/lineamiento-ins-colecta-puestos-moviles-2019.pdf',
}
export const SIHEVI = {
  sigla: 'Instrucciones SIHEVI',
  titulo: 'Instrucciones para registro y consulta de campañas extramurales en SIHEVI-INS',
  detalle: 'Instituto Nacional de Salud · Versión 1, 17 de septiembre de 2025',
  pdf: 'docs/ins-instrucciones-sihevi-campanas-2025.pdf',
}

export const FASES = [
  {
    id: 'antes',
    nombre: 'Antes de la colecta',
    resumen: 'Planeación, permisos, personal, sitio y alistamiento',
    fichas: [
      {
        titulo: 'Indicadores e inventarios',
        pagina: 5,
        puntos: [
          'Revise los indicadores de gestión durante la planeación, para tomar decisiones que contribuyan a la seguridad transfusional.',
          'Planee el número estimado de unidades discriminado por grupo sanguíneo, según niveles de inventario, comportamiento histórico y lo requerido por los servicios de transfusión.',
          'Establezca el cronograma de colectas y gestione con base en él los permisos ante las autoridades (uso del espacio público si se requiere, notificación a INVIMA).',
        ],
      },
      {
        titulo: 'Gestión de donantes',
        pagina: 5,
        puntos: [
          'Realice las jornadas en poblaciones consideradas de bajo riesgo de infecciones transmisibles por transfusión.',
          'Lleve a cabo jornadas de información y sensibilización previas, y motive la autoexclusión como conducta solidaria.',
          'Gestione con empresas los permisos para colectas frecuentes y la generación de semilleros de promotores.',
          'Convoque a donantes con histórico cuyo grupo sanguíneo se demande, siempre que estén dentro de los intervalos definidos entre donaciones.',
        ],
      },
      {
        titulo: 'Talento humano',
        pagina: 6,
        puntos: [
          'Establezca el número de personas para cada colecta (promotores, voluntarios, seleccionadores, flebotomistas) sin afectar la operación diaria del banco.',
          'Verifique que el personal asistente cuente con inducción y capacitación.',
          'Contemple qué hacer si se ausenta el personal designado.',
        ],
      },
      {
        titulo: 'Infraestructura del sitio',
        pagina: 6,
        puntos: [
          'Se recomienda una visita previa al sitio, dentro de la planeación.',
          'Gestione las autorizaciones de ubicación del equipamiento y del grupo de colecta.',
          'Las áreas de encuesta, valoración clínica y entrevista deben ser individuales e independientes, para que el donante perciba confidencialidad.',
          'Tenga en cuenta ventilación y control de temperatura: el rango está entre 15 °C y 24 °C, según el clima de la zona.',
        ],
      },
      {
        titulo: 'Sistema de gestión de calidad',
        pagina: 6,
        puntos: [
          'Revise documentos y registros del SGC para diligenciar todo lo relacionado con la campaña y su análisis posterior.',
          'Cuente con un mecanismo para la consulta sistemática de manuales, procedimientos e instructivos.',
          'Verifique que el programa de auditoría dé alcance a la colecta en puestos móviles.',
        ],
      },
      {
        titulo: 'Equipos, materiales e insumos',
        pagina: 7,
        puntos: [
          'Aliste según la campaña: carpas o unidad móvil, camillas, computadores o tabletas, acceso a internet, refrigeración, papelería, material informativo e insumos de colecta.',
          'Aliste los dispositivos de control de temperatura cuando la temperatura ambiente exceda la adecuada para la donación.',
        ],
      },
    ],
  },
  {
    id: 'durante',
    nombre: 'Durante la colecta',
    resumen: 'Personal, privacidad, cadena de frío y reacciones',
    fichas: [
      {
        titulo: 'Talento humano',
        pagina: 7,
        puntos: [
          'Cuente con personal capacitado en promoción y selección, ventana inmunológica, requisitos para donar y prevención y manejo de reacciones adversas a la donación (RAD).',
          'Disponga del recurso humano suficiente para responder de manera oportuna.',
        ],
      },
      {
        titulo: 'Trazabilidad',
        pagina: 7,
        puntos: [
          'Documente procedimientos y actividades de captación, selección y donación.',
          'Establezca formatos que registren promoción, selección, colecta, embalaje y envío de unidades, con trazabilidad completa.',
        ],
      },
      {
        titulo: 'Infraestructura',
        pagina: 8,
        puntos: [
          'Las condiciones de captación, selección y donación deben ser las mismas de los puestos fijos.',
          'Carpas y unidades móviles: encuesta privada e individual, entrevista individual, y extracción en sillones o camillas reclinables que permitan la posición de Trendelenburg.',
          'Deben estar en óptimas condiciones físicas, de limpieza, aseo y desinfección.',
        ],
      },
      {
        titulo: 'Materiales y equipos',
        pagina: 8,
        puntos: [
          'Controle los insumos entregados a cada equipo (bolsas, rótulos, encuestas) y su reingreso al banco, usados o sobrantes.',
          'Antes de aceptar a cada donante, consúltelo en SIHEVI-INS con su documento de identidad para acceder a su histórico de donaciones.',
          'Use equipos calibrados para el examen físico del donante.',
          'Los equipos para conservar la sangre deben tener calibración vigente y cadena de frío validada.',
        ],
      },
      {
        titulo: 'Temperatura ambiente y seguridad del donante',
        pagina: 8,
        puntos: [
          'En climas cálidos (más de 23 °C) y templados (15 °C a 23 °C), disponga de dispositivos que regulen la temperatura ambiente entre 15 °C y 24 °C, para disminuir el riesgo de RAD.',
          'Cuente con materiales, equipos y procedimientos para responder a RAD: botiquín y planes de contingencia.',
          'Establezca e implemente el manejo de residuos hospitalarios en el puesto móvil.',
        ],
      },
    ],
  },
  {
    id: 'despues',
    nombre: 'Después de la colecta',
    resumen: 'Indicadores, RAD, trazabilidad y mejora',
    fichas: [
      {
        titulo: 'Talento humano',
        pagina: 9,
        puntos: [
          'Establezca mecanismos sistemáticos de evaluación de conocimientos técnicos.',
          'Desarrolle jornadas de reinducción si son necesarias.',
          'Retroalimente los indicadores que dan cuenta del rendimiento de las campañas.',
        ],
      },
      {
        titulo: 'Calidad e indicadores',
        pagina: 9,
        puntos: [
          'Analice indicadores (% de donante habitual, tasas de positividad, entre otros) para definir acciones de mejora y metas.',
          'Determine las causas y haga análisis y seguimiento de las RAD presentadas.',
          'Haga ejercicios de trazabilidad para verificar el cumplimiento de lineamientos y procedimientos.',
          'Analice las encuestas de satisfacción e implemente acciones de mejora.',
          'Documente las no conformidades: análisis, acciones para evitarlas y seguimiento de recurrencias.',
        ],
      },
    ],
  },
]

export const PASOS_SIHEVI = [
  { titulo: 'Ingresar', pagina: 2, texto: 'En www.ins.gov.co, sección "Reporte de Información", opción SIHEVI-INS. Requiere usuario y contraseña asignados; se solicitan a soportesihevi@ins.gov.co.' },
  { titulo: 'Abrir el módulo', pagina: 3, texto: 'En el menú izquierdo: Banco de Sangre → Campañas Donación.' },
  { titulo: 'Registrar', pagina: 3, texto: 'Botón "Nueva Campaña": nombre, fecha y hora de inicio y fin, dirección, departamento y municipio, y nombre, teléfono y correo del responsable en el sitio. Termine con "Registrar campaña".' },
  { titulo: 'Carga masiva', pagina: 4, texto: '"Descargar Plantilla" para cargar más de 2 y hasta 999 campañas. No elimine ni agregue columnas u hojas. Fechas en formato dd/mm/aaaa. Si hay errores, el aplicativo los indica en la pantalla de comprobación.' },
  { titulo: 'Modificar o cancelar', pagina: 4, texto: 'Una campaña registrada habilita las opciones "Modificar" o "Cancelar". INVIMA y las coordinaciones pueden consultar esos cambios en el reporte de auditoría.' },
  { titulo: 'Cuidar el acceso', pagina: 3, texto: 'Más de 5 intentos con contraseña incorrecta inactivan el usuario; se reactiva escribiendo a soportesihevi@ins.gov.co. No deje contraseñas guardadas en los equipos.' },
]

export const REFERENCIAS = [
  { nombre: 'Decreto 1571 de 1993', detalle: 'La colecta puede hacerse en puestos fijos o móviles, que dependen de un banco de sangre y operan bajo su responsabilidad y control. Art. 41: ambiente y condiciones que garanticen seguridad, bienestar y respeto para donante, receptor y personal.', pagina: 4 },
  { nombre: 'Manual de Normas Técnicas, Administrativas y de Procedimientos en Bancos de Sangre (1996)', detalle: 'Citado para privacidad de las áreas, trazabilidad, condiciones de carpas y regulación de temperatura.', pagina: 10 },
  { nombre: 'Lineamiento técnico para la selección de donantes de sangre en Colombia (INS, 2018)', detalle: 'Citado para selección de donantes y calibración de equipos del examen físico.', pagina: 10 },
  { nombre: 'Resolución 3212 de 2018', detalle: 'Citada en relación con las poblaciones de bajo riesgo para las jornadas.', pagina: 10 },
  { nombre: 'Circular Externa 1000-0026 de 2017 (INS)', detalle: 'Ingreso, administración y tratamiento de datos en SIHEVI.', pagina: 10 },
]

export const FORMATOS = [
  { codigo: 'FO-BS-56', version: '01', nombre: 'Cronograma de campañas', donde: 'Calendario', ruta: '#/calendario' },
  { codigo: 'FO-BS-58', version: '01', nombre: 'Evaluación de campaña', donde: 'Campaña → Evaluación' },
  { codigo: 'FO-BS-105', version: '02', nombre: 'Envío de unidades de campañas extramurales', donde: 'Campaña → Envío' },
  { codigo: 'FO-BS-106', version: '00', nombre: 'Control de temperaturas campañas extramurales', donde: 'Campaña → Temperatura' },
]
