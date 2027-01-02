import type { FaqInsert } from '@repo/schemas';

/**
 * Questions of the home. The old site had none. The answers only say what Aluplast already
 * publishes or wrote in its request (docs/32): the source of each one is in docs/36, and Aluplast
 * has to confirm them.
 */
const QUESTIONS: readonly (readonly [question: string, answer: string])[] = [
    [
        '¿Qué fabrica Aluplast?',
        'Ventanas, puertas y cerramientos de aluminio y PVC a medida. También mamparas de baño, barandas, fachadas vidriadas, puertas de garaje, sistemas de control solar y muebles de exterior en aluminio.'
    ],
    [
        '¿Cómo pido un presupuesto?',
        'Elija los productos en el catálogo, agréguelos a «Mi pedido» y envíelo con sus datos. Si todavía no tiene las medidas, puede dejarlas vacías. Un vendedor lo contacta con el presupuesto. También puede escribirnos por WhatsApp.'
    ],
    [
        '¿Me ayudan a elegir la abertura?',
        'Sí. Un equipo de arquitectos y diseñadores lo ayuda a definir las aberturas más adecuadas para su proyecto, según la estética, el uso y la eficiencia energética.'
    ],
    [
        '¿Hacen la instalación?',
        'Sí. El servicio va desde la planificación hasta la colocación final, con flota propia y técnicos especializados.'
    ],
    [
        '¿A qué zonas llegan?',
        'Llegamos a obras en Entre Ríos, Buenos Aires, Santa Fe y zonas aledañas. Además, hacemos envíos a todo el país.'
    ],
    [
        '¿En qué colores se hacen las aberturas?',
        'Hay terminaciones anodizadas, blancas, negras, grises, en tonos bronce y símil madera. Las opciones dependen de cada producto: están en su ficha y en la página «Colores».'
    ],
    [
        '¿Qué tipos de vidrio ofrecen?',
        'Doble vidrio hermético (DVH), templado, laminado, acústico, antirrobo y de control solar, entre otros. En el asesoramiento se define cuál conviene en cada ambiente.'
    ],
    [
        '¿Dónde puedo ver los productos?',
        'En nuestros showrooms de Entre Ríos: Colón, Concepción del Uruguay, Concordia, Gualeguay, Gualeguaychú y Villa Elisa. El teléfono de cada uno está en «Sucursales».'
    ],
    [
        '¿Dónde se fabrican los productos?',
        'En nuestra planta de Urdinarrain, Entre Ríos, de más de 5.000 m². Fabricamos desde 1970 con aluminio 100 % virgen y con controles de calidad en cada pieza.'
    ],
    [
        '¿Puedo pagar en el sitio?',
        'No. El pedido es una solicitud de presupuesto: un vendedor confirma el precio y las condiciones.'
    ]
];

/** Questions as the API receives them. */
export const planFaqs = (): readonly FaqInsert[] =>
    QUESTIONS.map(([question, answer], position) => ({
        site: 'institutional',
        question,
        answer,
        position
    }));
