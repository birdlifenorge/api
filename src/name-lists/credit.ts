/** Who publishes the name lists. */
export const PUBLISHER = 'BirdLife Norge';

/** The credit the API asks for where a list's Norwegian names are shown. */
export const namesCredit = (label: string, kind: 'versioned' | 'earlier') =>
  `Norwegian names: Norsk navnekomité for fugl (NNKF), BirdLife Norge, ${kind === 'earlier' ? 'list' : 'version'} ${label}`;
