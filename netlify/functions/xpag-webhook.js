const adapt = require('./_adapter');
const webhookHandler = require('../../api/xpag-webhook');

exports.handler = adapt(webhookHandler);
