# Couronne de Cendre

Prototype web d'un jeu de stratégie médiévale tactique. Le joueur développe sa
maison, entraîne une compagnie persistante et affronte un autre seigneur sur un
champ de bataille hexagonal.

## Tranche jouable

- écran de royaume responsive ;
- champ de bataille isométrique en 3D ;
- déplacements avec coût de terrain ;
- activation alternée des unités ;
- brouillard de guerre basé sur la vision ;
- attaques à pourcentage avec hauteur, portée et couverture ;
- victoire lorsque le seigneur adverse tombe ;
- mode local à deux sur le même écran ;
- structure Supabase pour les comptes, maisons, soldats et parties.

## Développement

Prérequis : Node.js 22.13 ou supérieur.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Les variables Supabase restent optionnelles pour la démonstration locale :

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
```

Ne jamais placer une clé `service_role` ou une clé secrète dans une variable
`NEXT_PUBLIC_*`, car elle serait incluse dans le navigateur.

## Vérifications

```bash
npm run lint
npm test
npm run build
```

## Architecture

- Vinext, React et TypeScript pour l'application ;
- React Three Fiber pour le champ de bataille ;
- Supabase Auth pour les comptes ;
- Postgres avec RLS pour les maisons, soldats et parties ;
- Supabase Realtime avec canaux privés pour la synchronisation.

Le serveur devra devenir autoritaire avant une ouverture publique : le
navigateur ne doit pas décider seul des jets de précision, des dégâts ou du
vainqueur.
