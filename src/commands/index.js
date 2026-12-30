const commands = [require('./battle'), require('./stop'), require('./classement'), require('./aide')];
module.exports = new Map(commands.map(c => [c.data.name, c]));
