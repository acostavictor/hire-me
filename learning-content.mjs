/* Learning content is awareness practice, not an OSHA credential. */
export const VIDEOS = [
 ['floor','Floor openings','Aberturas en el suelo','falls-floor-fnl-eng-web'],['skylight','Skylights','Claraboyas','skylight-fnl-eng-web'],
 ['scaffold','Fixed scaffolds','Andamios fijos','scaffolding-fnl-eng-web'],['bridge','Bridge decking','Tableros de puentes','falls-from-bridge-fnl-eng-web'],
 ['roof','Reroofing','Reparación de techos','reroofing-fnl-eng-web'],['leadingEdge','Leading edge work','Trabajo en bordes','falls-leading-edge-fnl-eng-web'],
 ['cables','Pulling cables','Tendido de cables','pullingcables-fnl-eng-web'],['stone','Laying stone','Colocación de piedra','stone-laying-fnl-eng-web'],
 ['backover','Vehicle back-over','Vehículos en reversa','struck-by-backover-fnl-eng-web'],['crane','Swinging cranes','Movimiento de grúas','struck-by-crane-fnl-eng-web'],
 ['carbon','Carbon monoxide','Monóxido de carbono','carbon-monoxide-fnl-eng-web'],['trench','Trenching','Excavación de zanjas','trench-fnl-eng-web'],
 ['soil','Soil classification','Clasificación del suelo','soil-testing-fnl-eng-web'],['powercrane','Cranes near power lines','Grúas cerca de líneas eléctricas','crane-powerline-fnl-eng-web'],
 ['powerladder','Ladders near power lines','Escaleras cerca de líneas eléctricas','ladder-powerline-fnl-eng-web']
];
export const QUESTIONS = [
 ['What should you do when you find an unprotected fall hazard?','¿Qué debe hacer si encuentra un peligro de caída sin protección?','Stop and report it.','Detenerse y reportarlo.','Continue carefully without protection.','Continuar con cuidado sin protección.'],
 ['Which is a fall protection system?','¿Cuál es un sistema de protección contra caídas?','A guardrail system.','Un sistema de barandillas.','A warning to be careful by itself.','Solo una advertencia de tener cuidado.'],
 ['Who must provide required fall protection for employees?','¿Quién debe proporcionar la protección contra caídas requerida?','The employer.','El empleador.','Each worker must buy it independently.','Cada trabajador debe comprarla por su cuenta.'],
 ['Does this quiz replace site-specific safety training?','¿Este cuestionario reemplaza la capacitación de seguridad específica del lugar?','No. Follow the employer’s procedures.','No. Siga los procedimientos del empleador.','Yes, it replaces all required training.','Sí, reemplaza toda la capacitación requerida.']
];
export const FLASHCARDS = [
 ['What should you do if you see an unprotected fall hazard?','¿Qué hacer ante un peligro de caída sin protección?','Stop, keep clear, and report it.','Detenerse, alejarse y reportarlo.'],
 ['Name three fall protection systems.','Mencione tres sistemas de protección contra caídas.','Guardrails, safety nets, and personal fall arrest systems.','Barandillas, redes de seguridad y sistemas personales de detención de caídas.'],
 ['How should you work near moving equipment?','¿Cómo trabajar cerca de maquinaria en movimiento?','Follow the traffic plan, avoid blind spots, and communicate with the operator.','Siga el plan de tráfico, evite puntos ciegos y comuníquese con el operador.'],
 ['What should you do near overhead power lines?','¿Qué hacer cerca de líneas eléctricas aéreas?','Identify hazards and follow the employer’s safe-clearance procedures.','Identifique los peligros y siga los procedimientos de distancia segura del empleador.'],
 ['Who provides required training?','¿Quién proporciona la capacitación requerida?','The employer is responsible for required training.','El empleador es responsable de la capacitación requerida.'],
 ['What should a supervisor do when a hazard is reported?','¿Qué debe hacer un supervisor cuando se informa un peligro?','Protect workers and ensure the hazard is addressed.','Proteger a los trabajadores y asegurarse de que se atienda el peligro.']
];
export function watchedCount(progress) { const selected = new Set(Array.isArray(progress?.watched) ? progress.watched : []); return VIDEOS.filter(v=>selected.has(v[0])).length; }
export function earnedBadges(progress) { const count=watchedCount(progress); return [...(progress?.fallQuizPassed ? ['fall'] : []), ...[1,5,10,25,50,100].filter(n=>count>=n).map(n=>'video'+n)]; }
