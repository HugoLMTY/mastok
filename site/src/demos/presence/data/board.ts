type Text = [en: string, fr: string]
export interface Card { title: Text; tag: Text; color: string; who: string; progress?: number }

export const PEOPLE = [
  { id: 'me', name: 'You', color: '#2563eb' },
  { id: 'amelie', name: 'Amélie', color: '#e11d48' },
  { id: 'noah', name: 'Noah', color: '#0d9488', following: 'me' },
  { id: 'priya', name: 'Priya', color: '#7c3aed' },
]

export const COLUMNS: { title: Text; cards: Card[] }[] = [
  {
    title: ['To do', 'À faire'],
    cards: [
      { title: ['Book the food trucks', 'Réserver les food trucks'], tag: ['Catering', 'Restauration'], color: 'var(--chart-4)', who: 'NO' },
      { title: ['Print the site map', 'Imprimer le plan du site'], tag: ['Signage', 'Signalétique'], color: 'var(--chart-5)', who: 'PR' },
      { title: ['Ask for volunteers', 'Chercher des bénévoles'], tag: ['Team', 'Équipe'], color: 'var(--chart-3)', who: 'AM' },
      { title: ['Find a first-aid post', 'Trouver un poste de secours'], tag: ['Safety', 'Sécurité'], color: 'var(--chart-4)', who: 'NO' },
    ],
  },
  {
    title: ['In progress', 'En cours'],
    cards: [
      { title: ['Stage line-up, Saturday', 'Programme de la scène, samedi'], tag: ['Music', 'Musique'], color: 'var(--chart-3)', who: 'AM', progress: 70 },
      { title: ['Lantern workshop', 'Atelier lanternes'], tag: ['Kids', 'Enfants'], color: 'var(--chart-4)', who: 'PR', progress: 40 },
      { title: ['Stalls along Main Street', 'Stands sur la grand-rue'], tag: ['Layout', 'Implantation'], color: 'var(--chart-5)', who: 'NO', progress: 55 },
      { title: ['Lights for the evening', 'Éclairage du soir'], tag: ['Logistics', 'Logistique'], color: 'var(--chart-3)', who: 'AM', progress: 20 },
    ],
  },
  {
    title: ['Done', 'Terminé'],
    cards: [
      { title: ['Permit from the town hall', 'Autorisation de la mairie'], tag: ['Admin', 'Admin'], color: 'var(--chart-5)', who: 'NO' },
      { title: ['Poster design', "Dessin de l'affiche"], tag: ['Design', 'Design'], color: 'var(--chart-4)', who: 'PR' },
      { title: ['Rent the marquees', 'Louer les barnums'], tag: ['Logistics', 'Logistique'], color: 'var(--chart-3)', who: 'AM' },
      { title: ['Page on the website', 'Page sur le site web'], tag: ['Design', 'Design'], color: 'var(--chart-4)', who: 'PR' },
    ],
  },
]

/** A smooth loop around a point: the path of a scripted pointer at time `t` (seconds). */
export const loop = (t: number, x: number, y: number, w: number, h: number, speed: number) =>
  ({ x: x + w * Math.sin(t * speed), y: y + h * Math.sin(t * speed * 1.7 + 1) })
