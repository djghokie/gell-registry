const assert = require('assert');

const type = require('../type');

describe('type type', function() {
    it('materializes as a GELL#TYPE', function() {
        const type$ = type.materialize({ name: 'UNITTEST#TYPE' }).snapshot();

        assert.strictEqual(type$.type, 'GELL#TYPE');
        assert.strictEqual(type$.name, 'UNITTEST#TYPE');
    })
})
