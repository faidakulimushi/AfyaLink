const express = require('express');
const {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  updateProfile,
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { staffManagement } = require('../middleware/roleCheck');
const { attachFacilityScope } = require('../middleware/facilityScope');

const router = express.Router();

router.use(protect);

router.put('/profile', updateProfile);
router.get('/', staffManagement, attachFacilityScope, getAllUsers);
router.post('/', staffManagement, attachFacilityScope, createUser);
router.get('/:id', staffManagement, attachFacilityScope, getUserById);
router.put('/:id', staffManagement, attachFacilityScope, updateUser);
router.delete('/:id', staffManagement, attachFacilityScope, deleteUser);

module.exports = router;
