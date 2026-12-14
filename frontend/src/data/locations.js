export const MOCK_LOCATIONS = [
  {
    id: 'loc-1',
    name: 'Chitkara University',
    shortName: 'Chitkara Uni',
    address: 'Chandigarh-Patiala National Highway (NH-64), Rajpura, Punjab',
    lat: 30.5161,
    lng: 76.6592,
    tag: 'Campus',
    popular: true,
  },
  {
    id: 'loc-2',
    name: 'Rajpura Bus Stand',
    shortName: 'Rajpura Stand',
    address: 'Old GT Road, Rajpura City Centre, Punjab',
    lat: 30.4842,
    lng: 76.5947,
    tag: 'Transit',
    popular: true,
  },
  {
    id: 'loc-3',
    name: 'Chandigarh Railway Station',
    shortName: 'CDG Station',
    address: 'Daria, Industrial Area Phase I, Chandigarh',
    lat: 30.7027,
    lng: 76.8223,
    tag: 'Transit',
    popular: true,
  },
  {
    id: 'loc-4',
    name: 'Elante Mall',
    shortName: 'Elante',
    address: 'Plot No. 178-178A, Industrial Area Phase I, Chandigarh',
    lat: 30.7055,
    lng: 76.8013,
    tag: 'Shopping',
    popular: true,
  },
  {
    id: 'loc-5',
    name: 'Sector 17, Chandigarh',
    shortName: 'Sector 17 Plaza',
    address: 'City Centre Plaza, Sector 17, Chandigarh',
    lat: 30.7415,
    lng: 76.7794,
    tag: 'Hub',
    popular: true,
  },
  {
    id: 'loc-6',
    name: 'Chandigarh International Airport',
    shortName: 'IXC Airport',
    address: 'New Civil Air Terminal, Jhiurheri, Mohali, Punjab',
    lat: 30.6735,
    lng: 76.7885,
    tag: 'Airport',
    popular: true,
  },
];

export const DEFAULT_PICKUP = MOCK_LOCATIONS[0]; // Chitkara University
export const DEFAULT_DESTINATION = MOCK_LOCATIONS[3]; // Elante Mall

/** Saved places hold either coordinates or the id of a suggested place above. */
export const placeFromSaved = (p) =>
  Number.isFinite(p?.lat)
    ? { id: p.id, name: p.title, address: p.address, lat: p.lat, lng: p.lng }
    : MOCK_LOCATIONS.find((l) => l.id === p?.locationId) || null;
