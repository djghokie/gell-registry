const base = require('./base');
const javascript = require('gell-domain/binding/javascript');

const TYPE = "UNITTEST#TYPE";

const model = {
    name: TYPE,
    extends: [base.model],
    attributes: {
        type: {
            type: 'string',
            default: TYPE
        },
    }
}

module.exports = {
    TYPE,
    model,
    materialize: state$ => javascript.materialize(state$, model)
}
