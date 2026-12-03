const express = require('express');
const controller = require('../controllers/personajesController');
const { verificarToken, requerirRol } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(verificarToken);

router.get('/', controller.listar);
router.get('/equipo/:nombreEquipo', controller.porEquipo);
router.get('/:id', controller.obtener);

router.post('/', requerirRol('director'), controller.crear);
router.put('/:id', requerirRol('director'), controller.reemplazar);
router.patch('/:id', requerirRol('director'), controller.actualizar);
router.delete('/:id', requerirRol('director'), controller.eliminar);

module.exports = router;
