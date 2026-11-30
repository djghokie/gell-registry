const assert = require('assert');

const State = require('gell-state').default;

/**
 * Registry of named definitions ({ name, description, parameters, ... }), e.g. a store's named queries or operations
 */
class Registry extends State {

    register(def) {
        assert(def && typeof def === 'object', 'definition must be an object');

        const { name } = def;

        assert(name, 'definition must define "name" attribute to be registered');
        assert(!this.get(name), `definition (name=${name}) is already registered`);

        this.set(name, def);
    }

    registerModule(module) {
        Object.values(module).forEach(def => this.register(def));
    }

    names() {
        return this._internal.keys();
    }

    describe(name) {
        assert(name);

        const def = this.get(name);

        if (!def) return;

        const { description, parameters={} } = def;

        return {
            name,
            description,
            parameters: Object.keys(parameters).map(p => {
                const param = parameters[p];
                const { type, optional=false } = typeof param === 'string' ? { type: param } : param;

                return { name: p, type, optional };
            }),
        };
    }
    
}

module.exports = {
    Registry
}
