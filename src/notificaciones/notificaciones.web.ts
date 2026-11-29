/** En web no hay notificaciones locales: solo existen en el iPhone. */
export const iniciarNotificacionesHabitos = (_alTocar: (ruta: string) => void): (() => void) => () => {};

export const notificacionesPermitidasPorElSistema = async (): Promise<boolean> => false;
