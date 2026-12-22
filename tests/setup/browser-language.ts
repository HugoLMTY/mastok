// The component tests were written against the French texts: make the simulated browser French
// (the language tests stub `navigator` themselves).
Object.defineProperty(navigator, 'languages', { value: ['fr-FR', 'fr'], configurable: true })
Object.defineProperty(navigator, 'language', { value: 'fr-FR', configurable: true })
