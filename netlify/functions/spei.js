const adapt = require('./_adapter');
const speiHandler = require('../../api/spei');

exports.handler = adapt(speiHandler);
