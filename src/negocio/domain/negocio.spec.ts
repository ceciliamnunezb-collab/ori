// Datos del negocio: validación y resumen del horario para el pie.
import {
  horarioPorDia,
  resumirHorario,
  usuarioInstagram,
  usuarioThreads,
  validarNegocio,
} from './negocio';

const f = (diaSemana: number, horaInicio: string, horaFin: string) => ({
  diaSemana,
  horaInicio,
  horaFin,
});

describe('Resumen del horario', () => {
  it('agrupa los días seguidos con el mismo horario', () => {
    const franjas = [1, 2, 3, 4, 5].flatMap((d) => [
      f(d, '09:00', '13:00'),
      f(d, '15:00', '20:00'),
    ]);
    franjas.push(f(6, '09:00', '14:00'));
    expect(resumirHorario(franjas)).toEqual([
      'Lunes a viernes: 9 a 13 y 15 a 20 h',
      'Sábado: 9 a 14 h',
    ]);
  });

  it('dos días seguidos se unen con "y"; los no seguidos van aparte', () => {
    expect(
      resumirHorario([
        f(2, '10:00', '18:30'),
        f(3, '10:00', '18:30'),
        f(5, '10:00', '18:30'),
      ]),
    ).toEqual(['Martes y miércoles: 10 a 18:30 h', 'Viernes: 10 a 18:30 h']);
  });

  it('el domingo va al final de la semana', () => {
    expect(
      resumirHorario([f(0, '10:00', '14:00'), f(6, '10:00', '14:00')]),
    ).toEqual(['Sábado y domingo: 10 a 14 h']);
  });

  it('sin horario cargado no muestra nada', () => {
    expect(resumirHorario([])).toEqual([]);
  });

  it('da el horario de cada día, con null los días que no se atiende', () => {
    const dias = horarioPorDia([
      f(2, '15:00', '20:00'),
      f(2, '09:00', '13:00'),
      f(6, '09:00', '14:00'),
    ]);
    expect(dias).toHaveLength(7);
    expect(dias[0]).toBeNull();
    expect(dias[2]).toBe('9 a 13 y 15 a 20 h');
    expect(dias[6]).toBe('9 a 14 h');
  });
});

describe('Datos del negocio', () => {
  it('una aclaración sin dirección es un error', () => {
    const r = validarNegocio({
      direcciones: [{ direccion: '', aclaracion: 'Sábados' }],
    });
    expect(r.errores).toHaveLength(1);
  });

  it('admite hasta 5 direcciones', () => {
    const muchas = Array.from({ length: 6 }, (_, i) => ({
      direccion: `Calle ${i}`,
    }));
    expect(validarNegocio({ direcciones: muchas }).errores).toHaveLength(1);
  });

  it('normaliza el teléfono, el email y los usuarios de las redes', () => {
    const r = validarNegocio({
      nombreNegocio: ' Débora Rinaldo Hair & Makeup ',
      direcciones: [
        { direccion: ' Middleton 2078, Rosario ', aclaracion: '' },
        { direccion: 'Funes', aclaracion: 'Martes y jueves' },
        { direccion: '', aclaracion: '' },
      ],
      telefono: '0341 15 555-1234',
      email: 'Hola@Debi.com',
      instagram: 'https://www.instagram.com/debi.hair/',
      threads: 'https://www.threads.com/@debi.peluquera.maquilladora',
    });
    expect(r.errores).toEqual([]);
    expect(r.datos).toEqual({
      nombreNegocio: 'Débora Rinaldo Hair & Makeup',
      direcciones: [
        { direccion: 'Middleton 2078, Rosario', aclaracion: null },
        { direccion: 'Funes', aclaracion: 'Martes y jueves' },
      ],
      telefono: '+5493415551234',
      email: 'hola@debi.com',
      instagram: 'debi.hair',
      threads: 'debi.peluquera.maquilladora',
    });
  });

  it('todo es opcional: vacío queda en null', () => {
    expect(validarNegocio({}).datos).toEqual({
      nombreNegocio: null,
      direcciones: [],
      telefono: null,
      email: null,
      instagram: null,
      threads: null,
    });
  });

  it('rechaza teléfono, email y redes inválidos', () => {
    expect(
      validarNegocio({
        telefono: '555',
        email: 'sin-arroba',
        instagram: 'con espacios',
        threads: 'tampoco así',
      }).errores,
    ).toHaveLength(4);
  });

  it('acepta el usuario con @', () => {
    expect(usuarioInstagram('@debi.hair')).toBe('debi.hair');
    expect(usuarioThreads('@debi.peluquera')).toBe('debi.peluquera');
  });

  it('toma el usuario de Threads de un enlace .com o .net', () => {
    expect(usuarioThreads('https://threads.net/@debi.peluquera?x=1')).toBe(
      'debi.peluquera',
    );
  });
});
