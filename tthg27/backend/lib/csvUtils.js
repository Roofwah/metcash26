'use strict';

function removeBOM(str) {
  if (typeof str !== 'string') return str;
  return str.replace(/^\uFEFF/, '');
}

function cleanKeys(obj) {
  const cleaned = {};
  Object.keys(obj).forEach((key) => {
    const cleanKey = removeBOM(key.trim());
    cleaned[cleanKey] = obj[key];
  });
  return cleaned;
}

module.exports = { removeBOM, cleanKeys };