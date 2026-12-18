const adapt = require('./_adapter');
const speiStatusHandler = require('../../api/spei-status');

exports.handler = adapt(speiStatusHandler);
