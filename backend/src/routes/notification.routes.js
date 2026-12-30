const express = require('express');
const controller = require('../controllers/notification.controller');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

// Every account's own notifications; nothing here is public
router.use(authenticate);

router.get('/', controller.list);
router.post('/read', controller.markRead);
router.post('/dismiss', controller.dismiss);
router.get('/push-key', controller.pushKey);
router.post('/push-subscriptions', controller.subscribe);
router.delete('/push-subscriptions', controller.unsubscribe);
router.get('/prefs', controller.getPrefs);
router.patch('/prefs', controller.updatePrefs);

module.exports = router;
