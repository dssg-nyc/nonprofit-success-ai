import type { TrackText } from './types';

/**
 * Spanish lesson text (#82, phase 4). Drafted, not yet reviewed by a native speaker: the
 * lesson page says so until `reviewed` is set. Prompts stay usable in English-language AI
 * tools — modern assistants answer in the language they are asked in.
 */
export const ES_TRACKS: Record<string, TrackText> = {
  'ai-foundations': {
    reviewed: false,
    title: 'Fundamentos de IA',
    summary:
      'Empiece aquí. Para qué sirven y para qué no sirven las herramientas de IA, qué nunca debe pegar en ellas y cómo revisar lo que le dan, para que todo lo demás que aprenda sea seguro de usar.',
    lessons: {
      'what-ai-is-good-at': {
        title: 'Para qué sirve la IA y dónde se equivoca',
        why:
          'A los equipos pequeños les dicen que la IA les ahorrará horas, y luego reciben una respuesta segura que resulta ser falsa. Saber qué tareas hace bien la IA, y cuáles hace mal sin avisar, es la diferencia entre ahorrar tiempo y crear más trabajo.',
        watch: {
          steps: [
            'Sirve para: primeros borradores, reescribir para otro público, resumir un documento largo que usted le da, convertir notas en una lista, explicar una fórmula o un término.',
            'Falla en: datos que no se le dieron (puede inventar estadísticas, fundaciones, fechas límite y citas), noticias recientes, cálculos sobre tablas grandes y todo lo que requiere el contexto de su organización.',
            'La regla general: déle los datos y deje que se encargue de la redacción. Nunca le pida datos que luego use sin verificar.',
            'Compare la misma pregunta hecha de dos maneras: "¿Qué fundaciones financian programas juveniles en el Bronx?" (respuestas inventadas) frente a "Esta es la descripción de nuestro programa; reescríbala para un financiador" (útil).',
          ],
        },
        tryIt: {
          prompt:
            'Estas son mis notas de una reunión de personal. Conviértalas en una lista breve de decisiones y una lista de tareas con un responsable para cada una. No agregue nada que no esté en las notas.\n\n[pegue sus notas de la reunión, sin nombres de clientes ni donantes]',
          exampleOutput:
            'Decisiones:\n- Pasar la orientación de voluntarios al segundo sábado de cada mes.\n- Usar una sola hoja de inscripción para todos los eventos.\n\nTareas:\n- Coordinación de programas: actualizar el calendario de orientación antes del viernes.\n- Operaciones: crear la hoja de inscripción compartida.\n- Sin responsable en las notas: ¿quién escribe a los voluntarios del mes pasado?',
        },
        applyIt: [
          'Elija una tarea de esta semana que haya sido sobre todo escribir u ordenar texto.',
          'Anote los datos que necesita la tarea y pida a una herramienta de IA que se encargue solo de la redacción.',
          'Compare su borrador con lo que usted habría escrito. Anote qué conservó y qué corrigió.',
        ],
        checkIt: [
          'Cada dato, número, nombre y fecha del resultado vino de usted, no de la IA.',
          'No se agregó nada que usted no pidió (vale la pena repetir "No agregue nada").',
          'Suena como su organización, no como un folleto.',
        ],
        reflect: '¿Cuánto tardaba antes esa tarea, y cuánto con IA, contando su revisión?',
      },
      'your-ai-use-policy': {
        title: 'Su política de uso de IA en una página',
        why:
          'Cada vez más financiadores, juntas directivas y aliados preguntan cómo usa usted la IA. Una política de una página les responde y da permiso al personal y a los voluntarios para usar la IA con confianza y con límites claros.',
        watch: {
          steps: [
            'Una política útil cubre cinco cosas: qué herramientas están aprobadas, qué datos nunca deben entrar en ellas, quién revisa el trabajo hecho con IA antes de enviarlo, cuándo se informa del uso de IA y a quién preguntar.',
            'Que no pase de una página. Una política que nadie lee no protege a nadie.',
            'Nombre a un responsable que la actualice cada seis meses, porque las herramientas cambian.',
          ],
        },
        tryIt: {
          prompt:
            'Redacte una política de uso de IA de una página para una organización sin fines de lucro pequeña (8 empleados, 40 voluntarios) que trabaja con jóvenes. Incluya: herramientas aprobadas, datos que nunca deben ingresarse (información personal de clientes, jóvenes, donantes y voluntarios), revisión humana antes de publicar o enviar cualquier cosa, cuándo informamos que se usó IA y a quién consultar. Lenguaje sencillo, secciones cortas, sin jerga legal.',
          exampleOutput:
            'Herramientas aprobadas: Gemini en nuestra cuenta de Google Workspace; nada de cuentas personales para el trabajo.\nNunca ingresar: nombres, datos de contacto, notas de casos ni información sobre los jóvenes que atendemos, donantes o voluntarios.\nRevisión humana: un miembro del personal lee y edita todo lo que la IA ayudó a escribir antes de enviarlo o publicarlo.\nDivulgación: lo decimos cuando la IA redactó una parte importante de una propuesta, un informe o una declaración pública, si el financiador o el lector lo pide o lo exige.\nPreguntas: la Gerencia de Operaciones es responsable de esta política y la revisa cada seis meses.',
        },
        applyIt: [
          'Use la instrucción con el tamaño de su organización y la población que atiende.',
          'Compárela con cualquier política de datos o privacidad que ya tenga y con las reglas de sus financiadores.',
          'Pida la aprobación de su dirección ejecutiva o de la presidencia de la junta y compártala con el personal y los voluntarios.',
        ],
        checkIt: [
          'Nombra los tipos específicos de datos personales que maneja su organización.',
          'No promete nada que no pueda cumplir (por ejemplo, auditar cada uso de IA).',
          'Nombra a una persona real como responsable y una fecha de revisión.',
        ],
        reflect: '¿Quién en su organización ya usaba IA antes de tener una política, y para qué?',
      },
      'what-never-to-paste': {
        title: 'Lo que nunca debe pegar en una herramienta de IA',
        why:
          'Las personas que usted atiende le confían su información. La mayoría de las herramientas de IA pueden guardar lo que escribe, y algunas lo usan para entrenar modelos futuros. Una sola lista de clientes pegada puede romper esa confianza y sus compromisos con los financiadores.',
        watch: {
          steps: [
            'Nunca pegue: nombres, correos, teléfonos ni direcciones de clientes, donantes o voluntarios; notas de casos; datos de salud, migratorios o financieros; historiales de donaciones vinculados a una persona; contraseñas o números de cuenta.',
            'Se puede pegar: su declaración de misión pública, descripciones de programas, informes publicados, una convocatoria de subvención, sus propios borradores y datos de los que se quitó todo detalle identificable.',
            'Primero quite la identificación: cambie nombres por roles ("Participante A", "un donante importante"), redondee cifras y elimine todo lo que pueda señalar a una persona.',
            'Use la cuenta de trabajo de su organización, no una personal, para que su administración controle cuánto tiempo se guarda la información.',
          ],
        },
        tryIt: {
          prompt:
            'Voy a pegar una historia breve de un caso. Antes de usarla en un boletín, reescríbala para que nadie pueda ser identificado: cambie nombres por roles, quite edades, escuelas, barrios y fechas, y conserve el impacto de la historia.\n\n[pegue una historia a la que YA le quitó los nombres; practique primero con una inventada]',
          exampleOutput:
            'Un adolescente de nuestro programa extraescolar llegó callado y con dudas sobre la universidad. Durante el año, con tutorías semanales y un mentor, completó su primera solicitud universitaria y ahora ayuda a los estudiantes nuevos a hacer lo mismo.',
        },
        applyIt: [
          'Haga una lista de los tipos de datos personales que maneja su organización (expedientes de clientes, CRM de donantes, inscripciones de voluntarios).',
          'Para cada uno, anote si alguna vez puede entrar en una herramienta de IA. La respuesta por defecto es no.',
          'Agregue la lista a su política de uso de IA.',
        ],
        checkIt: [
          'Antes de pegar algo, pregúntese: ¿esto podría identificar a una persona real, solo o combinado con otros detalles?',
          'Los detalles pequeños cuentan: un cargo poco común, un pueblo pequeño y una edad juntos pueden identificar a alguien.',
          'Si tiene dudas, no lo pegue. Describa la situación en términos generales.',
        ],
        reflect: '¿Cuáles de sus tareas diarias involucran datos personales, y cómo las manejará ahora?',
      },
      'checking-ai-output': {
        title: 'Revisar lo que da la IA antes de enviarlo',
        why:
          'Todo lo que se envía con el nombre de su organización es responsabilidad suya, sin importar quién lo redactó. Una revisión de dos minutos detecta datos inventados, un tono equivocado y promesas que no puede cumplir.',
        watch: {
          steps: [
            'Datos: verifique cada número, fecha, nombre, cita y referencia con su propia fuente. Si no encuentra la fuente, bórrelo.',
            'Promesas: busque compromisos que no quería hacer ("atenderemos a 500 familias").',
            'Tono: léalo en voz alta. ¿Suena como ustedes y es respetuoso con las personas que atienden?',
            'Ajuste: ¿responde a lo que realmente se preguntó (la pregunta del financiador, la solicitud de la junta)?',
          ],
        },
        tryIt: {
          prompt:
            'Revise el siguiente borrador como un editor cuidadoso. Enumere: (1) cada afirmación que necesita una fuente, (2) cualquier promesa o compromiso, (3) cualquier frase que suene genérica o exagerada. No lo reescriba; solo enumere los problemas.\n\n[pegue un borrador hecho con ayuda de IA]',
          exampleOutput:
            '1. Afirmaciones que necesitan fuente: "atiende a más de 1,000 jóvenes al año"; "las tasas de graduación subieron un 40%".\n2. Compromisos: "nos expandiremos a tres sedes nuevas el próximo año".\n3. Genérico o exagerado: "impacto transformador que cambia vidas"; "apoyo comunitario sin igual".',
        },
        applyIt: [
          'Tome el último texto hecho con ayuda de IA que su organización envió o está por enviar.',
          'Use la instrucción de revisión y corrija cada problema con sus propios registros.',
          'Agregue las cuatro revisiones (datos, promesas, tono, ajuste) a su política de uso de IA como paso de revisión.',
        ],
        checkIt: [
          'Cada dato señalado ahora coincide con una fuente que puede mostrar.',
          'Cada compromiso es uno que su dirección aprobó.',
          'Un colega que no lo escribió lo ha leído.',
        ],
        reflect: '¿Qué detectó la revisión que usted habría pasado por alto?',
      },
    },
  },
};
