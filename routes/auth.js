const express = require('express');
const { iniciar, callback, perfil, proveedores } = require('../controllers/authController');
const { verificarToken } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/github', iniciar('github'));
router.get('/github/callback', callback('github'));
router.get('/google', iniciar('google'));
router.get('/google/callback', callback('google'));
router.get('/proveedores', proveedores);
router.get('/perfil', verificarToken, perfil);

module.exports = router;
