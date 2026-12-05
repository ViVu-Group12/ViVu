import { useState } from 'react';
import './trip-assistant.css';
import compass from '../assets/explore/assistant-compass.svg';
import launcherCompass from '../assets/explore/launcher-compass.svg';
import send from '../assets/explore/send.svg';
import minimize from '../assets/explore/minimize.svg';
import close from '../assets/explore/close.svg';

export function TripAssistant({
  initiallyOpen = true,
  context = 'Your travel companion',
}: {
  initiallyOpen?: boolean;
  context?: string;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [message, setMessage] = useState('');
  const [attempted, setAttempted] = useState(false);
  return open ? (
    <aside className="trip-assistant" aria-label="Trip Assistant">
      <header>
        <span className="assistant-icon">
          <img src={compass} alt="" />
        </span>
        <div>
          <strong>Trip Assistant</strong>
          <small>{context}</small>
        </div>
        <button aria-label="Minimize Trip Assistant" onClick={() => setOpen(false)}>
          <img src={minimize} alt="" />
        </button>
        <button aria-label="Close Trip Assistant" onClick={() => setOpen(false)}>
          <img src={close} alt="" />
        </button>
      </header>
      <div className="assistant-conversation">
        <p className="assistant-message">
          Welcome! Find places on the map and add the stops you choose to your trip.
        </p>
        <p className="assistant-offline">AI not connected yet. You can plan activities manually.</p>
        {attempted && (
          <p role="status" className="assistant-message">
            AI is not connected yet. Your message has not been sent.
          </p>
        )}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setAttempted(true);
        }}
      >
        <label htmlFor="trip-assistant-message">Message Trip Assistant</label>
        <textarea
          id="trip-assistant-message"
          value={message}
          maxLength={2000}
          rows={1}
          placeholder="Ask about places, timing, routes…"
          onChange={(event) => {
            setMessage(event.target.value);
            setAttempted(false);
          }}
        />
        <button type="submit" aria-label="Send message" disabled={!message.trim()}>
          <img src={send} alt="" />
        </button>
      </form>
    </aside>
  ) : (
    <button
      className="trip-assistant-launcher"
      aria-label="Open Trip Assistant"
      onClick={() => setOpen(true)}
    >
      <span className="assistant-launcher-icon">
        <img src={launcherCompass} alt="" />
      </span>
      <span>
        <strong>Trip Assistant</strong>
        <small>{context}</small>
      </span>
      <i aria-hidden="true" />
    </button>
  );
}
