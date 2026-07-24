import {
  Anvil,
  ArrowDown,
  Castle,
  ChevronRight,
  Coins,
  Cross,
  Flag,
  Hammer,
  Lock,
  Map,
  Shield,
  Swords,
  Trees,
  Users,
  Wheat,
} from 'lucide-react'
import { CLASS_LABELS, createInitialUnits } from '../game/rules'
import { isSupabaseConfigured } from '../lib/supabase'

interface KingdomViewProps {
  onStartBattle: () => void
}

const resources = [
  { label: 'Or', value: 1240, icon: Coins },
  { label: 'Nourriture', value: 860, icon: Wheat },
  { label: 'Bois', value: 430, icon: Trees },
  { label: 'Fer', value: 185, icon: Anvil },
]

const buildings = [
  {
    name: 'Château',
    level: 2,
    detail: 'Cœur de la Maison',
    icon: Castle,
    progress: 72,
    state: 'active',
  },
  {
    name: 'Caserne',
    level: 1,
    detail: '5 soldats disponibles',
    icon: Swords,
    progress: 46,
    state: 'active',
  },
  {
    name: 'Infirmerie',
    level: 1,
    detail: 'Aucun blessé',
    icon: Cross,
    progress: 30,
    state: 'active',
  },
  {
    name: 'Forge',
    level: 0,
    detail: 'Débloquée au château 3',
    icon: Hammer,
    progress: 0,
    state: 'locked',
  },
] as const

export function KingdomView({ onStartBattle }: KingdomViewProps) {
  const roster = createInitialUnits().filter((unit) => unit.team === 'ember')

  return (
    <main className="kingdom-page">
      <header className="kingdom-header">
        <a className="brand" href="#top" aria-label="Couronne de Cendre">
          <span className="brand__sigil"><Castle size={22} /></span>
          <span>
            <strong>Couronne de Cendre</strong>
            <small>Maison de Cendre</small>
          </span>
        </a>
        <div className="resource-row">
          {resources.map(({ label, value, icon: Icon }) => (
            <div className="resource" key={label} title={label}>
              <Icon size={16} />
              <span>{value.toLocaleString('fr-FR')}</span>
            </div>
          ))}
        </div>
        <div className="profile-chip">
          <span className={`status-dot ${isSupabaseConfigured ? 'status-dot--online' : ''}`} />
          <span>
            <strong>Seigneur Aldren</strong>
            <small>{isSupabaseConfigured ? 'Royaume synchronisé' : 'Sauvegarde locale'}</small>
          </span>
        </div>
      </header>

      <section className="kingdom-hero" id="top">
        <div className="kingdom-hero__art" aria-hidden="true" />
        <div className="kingdom-hero__grain" aria-hidden="true" />
        <div className="kingdom-hero__mist kingdom-hero__mist--one" aria-hidden="true" />
        <div className="kingdom-hero__mist kingdom-hero__mist--two" aria-hidden="true" />

        <div className="kingdom-hero__layout">
          <div className="kingdom-hero__content">
            <div className="hero-kicker">
              <span className="hero-kicker__line" />
              <span>Chapitre I · Les cendres se lèvent</span>
            </div>
            <h1>Un royaume.<br />Cinq vies.<br /><em>Une couronne.</em></h1>
            <p>
              Chaque soldat porte un nom, des cicatrices et une loyauté. Fortifiez
              Valcendre, formez votre compagnie et renversez le seigneur ennemi.
            </p>
            <div className="hero-actions">
              <button className="primary-button primary-button--large" type="button" onClick={onStartBattle}>
                <Swords size={20} /> Entrer dans la bataille
              </button>
              <a className="secondary-button" href="#compagnie">
                Préparer la compagnie <ArrowDown size={17} />
              </a>
            </div>
            <div className="hero-footnote">
              <span><Shield size={14} /> Stratégie tour par tour</span>
              <span><Users size={14} /> Deux joueurs en local</span>
              <span><Map size={14} /> Plateau tactique</span>
            </div>
          </div>

          <aside className="war-dispatch">
            <div className="war-dispatch__top">
              <span className="eyebrow">Prochaine bataille</span>
              <span className="threat-pill"><span /> Menace élevée</span>
            </div>
            <div className="war-dispatch__map" aria-hidden="true">
              <span className="map-river" />
              <span className="map-road" />
              <span className="map-point map-point--home"><Castle size={15} /></span>
              <span className="map-point map-point--enemy"><Flag size={15} /></span>
            </div>
            <div className="war-dispatch__copy">
              <div>
                <small>Le Gué des Corbeaux</small>
                <strong>Maison du Fer</strong>
              </div>
              <span>5 contre 5</span>
            </div>
            <button className="war-dispatch__button" type="button" onClick={onStartBattle}>
              Ouvrir la carte tactique <ChevronRight size={16} />
            </button>
          </aside>
        </div>
      </section>

      <section className="kingdom-content" id="compagnie">
        <div className="content-heading">
          <div>
            <span className="eyebrow">Votre domaine</span>
            <h2>La forteresse de Valcendre</h2>
          </div>
          <button className="text-button" type="button">
            Gérer le royaume <ChevronRight size={17} />
          </button>
        </div>

        <div className="building-grid">
          {buildings.map(({ name, level, detail, icon: Icon, progress, state }) => (
            <article className={`building-card ${state === 'locked' ? 'is-locked' : ''}`} key={name}>
              <div className="building-card__icon">
                {state === 'locked' ? <Lock size={23} /> : <Icon size={25} />}
              </div>
              <div className="building-card__copy">
                <div>
                  <h3>{name}</h3>
                  <span>{level > 0 ? `Niveau ${level}` : 'Verrouillée'}</span>
                </div>
                <p>{detail}</p>
                <div className="building-progress">
                  <span style={{ width: `${progress}%` }} />
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="dashboard-grid">
          <section className="panel">
            <div className="panel__header">
              <div>
                <span className="eyebrow">Compagnie active</span>
                <h2>Les Loups Cendrés</h2>
              </div>
              <span className="command-points">46 / 100 PC</span>
            </div>
            <div className="soldier-list">
              {roster.map((unit) => (
                <div className="soldier-row" key={unit.id}>
                  <span className="soldier-row__avatar">{unit.name.slice(0, 1)}</span>
                  <span className="soldier-row__identity">
                    <strong>{unit.name}</strong>
                    <small>{CLASS_LABELS[unit.unitClass]}</small>
                  </span>
                  <span className="soldier-row__level">Niv. {unit.level}</span>
                  <span className="soldier-row__status">Prêt</span>
                </div>
              ))}
            </div>
          </section>

          <aside className="panel dispatch-panel">
            <span className="eyebrow">Conseil de guerre</span>
            <h2>Le Gué des Corbeaux</h2>
            <p>
              Les éclaireurs de la Maison du Fer occupent la rive nord. Le brouillard
              offre une occasion d’approche discrète.
            </p>
            <dl>
              <div><dt>Météo</dt><dd>Brume légère</dd></div>
              <div><dt>Terrain</dt><dd>Forêts et boue</dd></div>
              <div><dt>Objectif</dt><dd>Vaincre le seigneur</dd></div>
            </dl>
            <button className="secondary-button" type="button" onClick={onStartBattle}>
              Voir le champ de bataille <ChevronRight size={17} />
            </button>
          </aside>
        </div>
      </section>
    </main>
  )
}
