import React from 'react';
import { CheckCircle2, PackageCheck } from 'lucide-react';
import { BACKEND_ORIGIN } from '../../../../shared/api/runtimeConfig';

const imageUrl = (vehicle) => {
  const raw = String(vehicle?.image || vehicle?.icon || '').trim();
  if (!raw || /^(https?:|data:image\/|blob:)/i.test(raw)) return raw;
  return `${BACKEND_ORIGIN}/${raw.replace(/^\/+/, '')}`;
};

/**
 * The vehicles a customer can book, each with its own price. `quotes` holds
 * `{ fare, error }` per vehicle id once the server has answered.
 */
const VehicleChoice = ({ vehicles, quotes, hasTrip, chosenId, onChoose, onRetry, getId, isDark }) => {
  const answers = vehicles.map((vehicle) => quotes[getId(vehicle)]);
  const allFailed = hasTrip && answers.length > 0 && answers.every((answer) => answer?.error);

  return (
    <section className="mt-8 space-y-3" aria-label="Choose your vehicle">
      <p className={`text-[11px] font-black uppercase tracking-[0.16em] ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Choose your vehicle</p>

      {allFailed ? (
        <div className={`flex items-center justify-between gap-3 rounded-2xl border p-3 text-[12px] font-bold ${isDark ? 'border-[#1F2937] bg-[#111827] text-white' : 'border-slate-200 bg-white text-slate-900'}`}>
          <span>{answers[0].error}</span>
          <button type="button" onClick={onRetry} className="shrink-0 underline">Try again</button>
        </div>
      ) : null}

      <div role="radiogroup" aria-label="Vehicles" className="space-y-2">
        {vehicles.map((vehicle) => {
          const id = getId(vehicle);
          const answer = quotes[id];
          const isChosen = id === chosenId;
          const image = imageUrl(vehicle);
          let price = '--';
          if (answer?.fare) price = `Rs ${answer.fare.approx}`;
          else if (answer?.error) price = 'Not available';
          else if (hasTrip) price = '...';

          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={isChosen}
              disabled={Boolean(answer?.error)}
              onClick={() => onChoose(id)}
              // Plain colour values: the user theme repaints the slate buttons yellow.
              className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors disabled:opacity-60 ${
                isDark
                  ? `text-white ${isChosen ? 'border-[#FFC400] bg-[#2B2509]' : 'border-[#1F2937] bg-[#111827]'}`
                  : `text-slate-900 ${isChosen ? 'border-[#E0A800] bg-[#FFF6D6]' : 'border-slate-200 bg-white'}`
              }`}
            >
              <span className="flex h-12 w-16 shrink-0 items-center justify-center">
                {image
                  ? <img src={image} alt="" loading="lazy" className="max-h-12 max-w-16 object-contain" />
                  : <PackageCheck size={24} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[14px] font-black">
                  {vehicle.name}
                  {isChosen ? <CheckCircle2 size={16} className={`shrink-0 ${isDark ? 'text-[#FFC400]' : 'text-[#8A6500]'}`} /> : null}
                </span>
                <span className={`block text-[11px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>{vehicle.short_description}</span>
              </span>
              <span className={`shrink-0 font-black ${answer?.error ? 'text-[11px]' : 'text-[16px]'}`}>{price}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default VehicleChoice;
