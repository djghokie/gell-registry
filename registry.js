const State = require('gell-state').default;

class Registry extends State {

    constructor(nameOf = def => def.name) {
        super();

        this.nameOf = nameOf;
    }

    register(def) {
        this.set(this.nameOf(def), def);

        return def;
    }

    registerModule(module) {
        Object.values(module).forEach(def => this.register(def));
    }

    names() {
        return this._internal.keys();
    }

}

module.exports = {
    Registry
}
