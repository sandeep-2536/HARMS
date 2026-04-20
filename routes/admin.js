const express = require('express');
const router = express.Router();
const { ensureRole } = require('../middlewares/auth');
const c = require('../controllers/adminController');

router.use(ensureRole('admin'));

router.get('/dashboard', c.getDashboard);
router.get('/users', c.getUsers);
router.get('/users/add', c.getAddUser);
router.post('/users/add', c.addUser);
router.get('/users/:id/edit', c.getEditUser);
router.post('/users/:id/edit', c.editUser);
router.delete('/users/:id', c.deleteUser);
router.get('/appointments', c.getAppointments);
router.get('/doctors', c.getDoctors);
router.get('/nurses', c.getNurses);

module.exports = router;
