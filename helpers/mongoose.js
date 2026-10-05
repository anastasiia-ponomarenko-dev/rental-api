module.exports = function normalizeErrors(errors) {
  const normalizedErrors = []

  for (const property in errors) {
    if (Object.prototype.hasOwnProperty.call(errors, property)) {
      normalizedErrors.push({
        title: property,
        detail: errors[property].message,
      })
    }
  }

  return normalizedErrors
}
