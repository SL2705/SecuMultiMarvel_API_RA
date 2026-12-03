const personajes = [
    { id: 1, nombre: 'Tony Stark', alias: 'Iron Man', equipo: 'Avengers', universo: 'Tierra-616', nivelPoder: 90, vivo: true },
    { id: 2, nombre: 'Steve Rogers', alias: 'Captain America', equipo: 'Avengers', universo: 'Tierra-616', nivelPoder: 80, vivo: true },
    { id: 3, nombre: 'Natasha Romanoff', alias: 'Black Widow', equipo: 'Avengers', universo: 'Tierra-616', nivelPoder: 70, vivo: true },
    { id: 4, nombre: 'Peter Parker', alias: 'Spider-Man', equipo: 'Avengers', universo: 'Tierra-616', nivelPoder: 85, vivo: true },
    { id: 5, nombre: 'Reed Richards', alias: 'Mr Fantastic', equipo: 'Four Fantastic', universo: 'Tierra-616', nivelPoder: 85, vivo: true },
    { id: 6, nombre: 'Loki Laufeyson', alias: 'Loki', equipo: 'TVA', universo: 'Tierra-199999', nivelPoder: 95, vivo: true },
    { id: 7, nombre: 'Tony Stark', alias: 'Superior Iron Man', equipo: 'Iluminati', universo: 'Tierra-838', nivelPoder: 90, vivo: true },
    { id: 8, nombre: 'Charles Xavier', alias: 'Professor X', equipo: 'X-Men', universo: 'Tierra-616', nivelPoder: 90, vivo: true }
];

const misiones = [
    {
        id: 1,
        titulo: 'Operación Asedio a Asgard',
        nivelRiesgo: 'Omega',
        universo: 'Tierra-616',
        estado: 'En curso',
        heroesAsignados: [1, 2, 6],
        artefactosAsignados: [1]
    },
    {
        id: 2,
        titulo: 'Infiltración en la Zona Negativa',
        nivelRiesgo: 'Alto',
        universo: 'Tierra-616',
        estado: 'Pendiente',
        heroesAsignados: [5],
        artefactosAsignados: [2]
    },
    {
        id: 3,
        titulo: 'Contención del Multiverso',
        nivelRiesgo: 'Omega',
        universo: 'Tierra-838',
        estado: 'Pendiente',
        heroesAsignados: [],
        artefactosAsignados: []
    },
    {
        id: 4,
        titulo: 'Patrulla del Barrio',
        nivelRiesgo: 'Bajo',
        universo: 'Tierra-616',
        estado: 'Completada',
        heroesAsignados: [4],
        artefactosAsignados: []
    },
    {
        id: 5,
        titulo: 'Rescate en el Limbo',
        nivelRiesgo: 'Medio',
        universo: 'Tierra-92131',
        estado: 'En curso',
        heroesAsignados: [3, 8],
        artefactosAsignados: [3]
    },
    {
        id: 6,
        titulo: 'Auditoría de la TVA',
        nivelRiesgo: 'Alto',
        universo: 'Tierra-199999',
        estado: 'Pendiente',
        heroesAsignados: [6],
        artefactosAsignados: []
    }
];

const artefactos = [
    { id: 1, nombre: 'Tesseracto', origen: 'Asgard', nivelAmenaza: 95, disponible: true, portadorId: null },
    { id: 2, nombre: 'Ojo de Agamotto', origen: 'Kamar-Taj', nivelAmenaza: 88, disponible: true, portadorId: null },
    { id: 3, nombre: 'Máscara de Doom', origen: 'Latveria', nivelAmenaza: 72, disponible: false, portadorId: 7 },
    { id: 4, nombre: 'Guantelete del Infinito', origen: 'Nidavellir', nivelAmenaza: 100, disponible: true, portadorId: null },
    { id: 5, nombre: 'Cetro de Loki', origen: 'Asgard', nivelAmenaza: 80, disponible: true, portadorId: null },
    { id: 6, nombre: 'Cubo Cósmico', origen: 'Tierra-616', nivelAmenaza: 90, disponible: false, portadorId: 5 }
];

const siguienteId = coleccion => coleccion.reduce((maximo, elemento) => Math.max(maximo, elemento.id), 0) + 1;

module.exports = { personajes, misiones, artefactos, siguienteId };
