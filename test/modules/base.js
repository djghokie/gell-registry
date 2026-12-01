const { randomUUID } = require('node:crypto');

const model = {
    attributes: {
        id: {
            type: 'uuid',
            default: z => randomUUID()
        },
        type: 'string',
    }
}

module.exports = { model };
