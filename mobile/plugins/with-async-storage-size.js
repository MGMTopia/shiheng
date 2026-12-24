const { withGradleProperties } = require('expo/config-plugins');

// AsyncStorage caps its Android database at 6 MB unless told otherwise. The diary, recipes and
// a kept copy of damaged data all live there, and each diary entry now carries the values it was
// logged with, so give it room. Raising the cap does not touch data already stored.
const KEY = 'AsyncStorage_db_size_in_MB';
const SIZE_MB = '64';

module.exports = function withAsyncStorageSize(config) {
  return withGradleProperties(config, (next) => {
    next.modResults = next.modResults.filter((item) => !(item.type === 'property' && item.key === KEY));
    next.modResults.push({ type: 'property', key: KEY, value: SIZE_MB });
    return next;
  });
};
