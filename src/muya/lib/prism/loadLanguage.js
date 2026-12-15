import components from 'prismjs/components.js'
import getLoader from 'prismjs/dependencies'

const grammars = import.meta.glob('/node_modules/prismjs/components/prism-*.min.js')

/**
 * The set of all languages which have been loaded using the below function.
 *
 * @type {Set<string>}
 */
export const loadedLanguages = new Set(['markup', 'css', 'clike', 'javascript'])

const { languages } = components

// Look for the origin languge by alias
export const transformAliasToOrigin = langs => {
  const result = []
  for (const lang of langs) {
    if (languages[lang]) {
      result.push(lang)
    } else {
      const language = Object.keys(languages).find(name => {
        const l = languages[name]
        if (l.alias) {
          return l.alias === lang || Array.isArray(l.alias) && l.alias.includes(lang)
        }
        return false
      })

      if (language) {
        result.push(language)
      } else {
        // The lang is not exist, the will handle in `initLoadLanguage`
        result.push(lang)
      }
    }
  }

  return result
}

function initLoadLanguage (Prism) {
  return async function loadLanguages (langs) {
    // If no argument is passed, load all components
    if (!langs) {
      langs = Object.keys(languages).filter(lang => lang !== 'meta')
    }

    if (langs && !langs.length) {
      return Promise.reject(new Error('The first parameter should be a list of load languages or single language.'))
    }

    if (!Array.isArray(langs)) {
      langs = [langs]
    }

    const results = []
    // The user might have loaded languages via some other way or used `prism.js` which already includes some
    // We don't need to validate the ids because `getLoader` will ignore invalid ones
    const loaded = [...loadedLanguages, ...Object.keys(Prism.languages)]

    const install = async lang => {
      if (!(lang in components.languages)) return { lang, status: 'noexist' }
      if (loadedLanguages.has(lang)) return { lang, status: 'cached' }

      const load = grammars[`/node_modules/prismjs/components/prism-${lang}.min.js`]
      if (!load) return { lang, status: 'noexist' }
      const { default: register } = await load()
      delete Prism.languages[lang]
      register(Prism)
      loadedLanguages.add(lang)
      return { lang, status: 'loaded' }
    }

    // Register each grammar after the languages it extends.
    for (const lang of getLoader(components, langs, loaded).getIds()) {
      results.push(await install(lang))
    }
    return results
  }
}

export default initLoadLanguage
