const assert = require('assert');

const event = require('../event');

describe('event type', function() {
    it('materializes as a GELL#EVENT', function() {
        const event$ = event.materialize({ name: 'gello', roles: ['admin'] }).snapshot();

        assert.strictEqual(event$.type, 'GELL#EVENT');
        assert.strictEqual(event$.name, 'gello');
        assert.deepStrictEqual(event$.roles, ['admin']);
    })
})
