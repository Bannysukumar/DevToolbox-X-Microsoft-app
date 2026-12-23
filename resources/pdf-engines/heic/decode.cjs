const libheif = require('./libheif-bundle.cjs')()
module.exports = require('./heic-lib.cjs')(libheif).one

