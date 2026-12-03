const assert = require('assert');

const { Registry } = require('../registry');

describe('Registry', function() {

    let registry;

    function definition(name, extra={}) {
        return {
            name,
            description: `"${name}" definition`,
            parameters: {},
            ...extra
        };
    }

    beforeEach(function() {
        registry = new Registry();
    })

    describe('register', function() {
        it('registers a definition by name', function() {
            const def = definition('unittest.one');

            registry.register(def);

            assert.strictEqual(registry.get('unittest.one'), def);
        })

        it('returns the definition', function() {
            const def = definition('unittest.one');

            assert.strictEqual(registry.register(def), def);
        })

        it('names definitions with a custom naming function', function() {
            const events = new Registry(m => m.__metadata.name);
            const event = { __metadata: { name: 'unittest.event' }, action() {} };

            events.register(event);

            assert.strictEqual(events.get('unittest.event'), event);
        })

        it('overwrites a definition registered under the same name', function() {
            const second = definition('unittest.one');

            registry.register(definition('unittest.one'));
            registry.register(second);

            assert.strictEqual(registry.get('unittest.one'), second);
            assert.deepStrictEqual(Array.from(registry.names()), ['unittest.one']);
        })

        it('does not check the definition', function() {
            assert.doesNotThrow(() => registry.register({ description: 'no name' }));
        })
    })

    describe('registerModule', function() {
        it('registers every exported definition', function() {
            registry.registerModule({
                one: definition('unittest.one'),
                two: definition('unittest.two'),
            });

            assert.deepStrictEqual(Array.from(registry.names()).sort(), ['unittest.one', 'unittest.two']);
        })

        it('registers by definition name, not export name', function() {
            registry.registerModule({ exportName: definition('unittest.one') });

            assert(registry.get('unittest.one'));
            assert.strictEqual(registry.get('exportName'), undefined);
        })
    })

    describe('names', function() {
        it('no definitions', function() {
            assert.strictEqual(Array.from(registry.names()).length, 0);
        })

        it('lists registered names in registration order', function() {
            registry.register(definition('unittest.b'));
            registry.register(definition('unittest.a'));

            assert.deepStrictEqual(Array.from(registry.names()), ['unittest.b', 'unittest.a']);
        })
    })

    describe('snapshot', function() {
        it('maps names to the definitions themselves', function() {
            const def = definition('unittest.one', { filter: () => [] });

            registry.register(def);

            const registry$ = registry.snapshot();

            assert.deepStrictEqual(registry$, { 'unittest.one': def });
            assert.strictEqual(registry$['unittest.one'].filter, def.filter);
        })
    })

    it('does not describe definitions', function() {
        assert.strictEqual(registry.describe, undefined);
    })
})
