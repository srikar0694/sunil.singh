import { useMemo } from 'react';
import { formatRange, sortEvents } from '../lib/defaults';
import { placeholderArt } from '../lib/placeholder';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DateBlock = ({ iso }) => {
  const [, m, d] = iso.split('-').map(Number);
  return (
    <span className="ev-date" aria-hidden="true">
      <b>{d}</b>
      <i>{MONTHS[m - 1]}</i>
    </span>
  );
};

const EventLink = ({ event, labels }) =>
  event.link ? (
    <a className="link-arrow" href={event.link} target="_blank" rel="noreferrer">
      {event.linkLabel || labels.eventsDetails} <span aria-hidden="true">→</span>
    </a>
  ) : null;

/** Ongoing events as large highlighted cards, upcoming ones as a dated list. Past events are hidden. */
export const Events = ({ events, labels }) => {
  const { live, next } = useMemo(() => sortEvents(events), [events]);
  if (!live.length && !next.length) return null;

  return (
    <section className="events" id="events">
      <div className="events__head" data-rise>
        <p className="eyebrow">{labels.eventsEyebrow}</p>
        <h2>{labels.eventsTitle}<br /><em>{labels.eventsTitleAccent}</em></h2>
      </div>

      {live.map((e) => (
        <article key={e.id} className="ev-live" data-rise>
          <div className="ev-live__media">
            <img src={e.image || placeholderArt(e.id, 'dawn', 1.5)} alt="" loading="lazy" />
          </div>
          <div className="ev-live__body">
            <span className="ev-badge"><i aria-hidden="true" />{labels.eventsLive}</span>
            <h3>{e.title}</h3>
            <p className="ev-meta">
              {formatRange(e.start, e.end)}
              {e.time && <> · {e.time}</>}
              {e.location && <> · {e.location}</>}
            </p>
            {e.description && <p className="ev-desc">{e.description}</p>}
            <EventLink event={e} labels={labels} />
          </div>
        </article>
      ))}

      {next.length > 0 && (
        <div className="ev-next">
          <p className="ev-next__label" data-rise>{labels.eventsUpcoming}</p>
          <ol>
            {next.map((e) => (
              <li key={e.id} data-rise>
                <DateBlock iso={e.start} />
                <div className="ev-next__body">
                  <h3>{e.title}</h3>
                  <p className="ev-meta">
                    {formatRange(e.start, e.end)}
                    {e.time && <> · {e.time}</>}
                    {e.location && <> · {e.location}</>}
                  </p>
                  {e.description && <p className="ev-desc">{e.description}</p>}
                </div>
                {e.image && <img className="ev-next__img" src={e.image} alt="" loading="lazy" />}
                <EventLink event={e} labels={labels} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
};
