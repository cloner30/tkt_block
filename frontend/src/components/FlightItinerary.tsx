import type { FlightBlock, RoutingType } from '../types';
import {
  formatLayoverDuration,
  formatTime,
  isOvernight,
  routingLabel,
} from '../types';

interface FlightItineraryProps {
  block: Pick<
    FlightBlock,
    | 'departure_city'
    | 'arrival_city'
    | 'outbound_date'
    | 'return_date'
    | 'outbound_flight_no'
    | 'return_flight_no'
    | 'outbound_routing'
    | 'outbound_departure_time'
    | 'outbound_arrival_time'
    | 'connection_city'
    | 'connection_arrival_time'
    | 'connection_departure_time'
    | 'outbound_flight_no_2'
    | 'return_routing'
    | 'return_departure_time'
    | 'return_arrival_time'
    | 'return_connection_city'
    | 'return_connection_arrival_time'
    | 'return_connection_departure_time'
    | 'return_flight_no_2'
  >;
  compact?: boolean;
}

function RoutingBadge({ routing }: { routing?: RoutingType }) {
  const label = routingLabel(routing || 'DIRECT');
  const isDirect = (routing || 'DIRECT') === 'DIRECT';
  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
        isDirect ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'
      }`}
    >
      {label}
    </span>
  );
}

function TimelineStop({
  city,
  kind,
  time,
  date,
  flightNo,
  overnight,
  compact,
  isLast,
}: {
  city: string;
  kind: 'DEP' | 'ARR';
  time?: string;
  date?: string;
  flightNo?: string;
  overnight?: boolean;
  compact?: boolean;
  isLast?: boolean;
}) {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <div
          className={`rounded-full border-2 shrink-0 ${
            kind === 'DEP' ? 'border-primary bg-primary/10' : 'border-accent bg-accent/10'
          } ${compact ? 'w-2.5 h-2.5 mt-1.5' : 'w-3 h-3 mt-2'}`}
        />
        {!isLast && <div className="w-px flex-1 bg-gray-200 min-h-[1.25rem] mt-1" />}
      </div>
      <div className={`pb-4 min-w-0 ${isLast ? 'pb-0' : ''}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`font-medium text-primary ${compact ? 'text-xs' : 'text-sm'}`}
          >
            {city}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
              kind === 'DEP'
                ? 'bg-primary/10 text-primary'
                : 'bg-accent/10 text-accent'
            }`}
          >
            {kind}
          </span>
          {flightNo && (
            <span className={`font-mono text-gray-500 ${compact ? 'text-xs' : 'text-sm'}`}>
              {flightNo}
            </span>
          )}
        </div>
        <p className={`text-gray-600 mt-0.5 ${compact ? 'text-xs' : 'text-sm'}`}>
          {date && <span>{date} · </span>}
          {formatTime(time)}
          {overnight && kind === 'ARR' && (
            <span className="text-amber-600 ml-1 text-xs">+1 day</span>
          )}
        </p>
      </div>
    </div>
  );
}

function LayoverRow({
  city,
  duration,
  compact,
}: {
  city: string;
  duration: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex gap-3 ${compact ? 'py-1' : 'py-2'}`}>
      <div className="w-3 flex justify-center">
        <div className="w-px h-full bg-gray-200" />
      </div>
      <p className={`text-gray-500 italic ${compact ? 'text-xs' : 'text-sm'}`}>
        Layover in {city}
        {duration && <span className="not-italic text-gray-400"> · {duration}</span>}
      </p>
    </div>
  );
}

function ItinerarySection({
  title,
  routing,
  from,
  to,
  date,
  depTime,
  arrTime,
  flightNo,
  connectionCity,
  connectionArr,
  connectionDep,
  flightNo2,
  compact,
}: {
  title: string;
  routing?: RoutingType;
  from: string;
  to: string;
  date?: string;
  depTime?: string;
  arrTime?: string;
  flightNo: string;
  connectionCity?: string;
  connectionArr?: string;
  connectionDep?: string;
  flightNo2?: string;
  compact?: boolean;
}) {
  const isOneStop = routing === 'ONE_STOP';
  const hasConnection = isOneStop && connectionCity && connectionArr && connectionDep;
  const incompleteOneStop = isOneStop && !hasConnection;

  if (incompleteOneStop) {
    return (
      <div className={compact ? 'space-y-2' : 'space-y-3'}>
        <div className="flex items-center gap-2">
          <h4 className={`font-semibold text-gray-700 ${compact ? 'text-xs' : 'text-sm'}`}>
            {title}
          </h4>
          <RoutingBadge routing={routing} />
          <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
            Incomplete connection data
          </span>
        </div>
      </div>
    );
  }

  const layover = formatLayoverDuration(connectionArr, connectionDep);
  const overnightFinal = isOvernight(
    isOneStop ? connectionDep : depTime,
    arrTime
  );

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <div className="flex items-center gap-2">
        <h4 className={`font-semibold text-gray-700 ${compact ? 'text-xs' : 'text-sm'}`}>
          {title}
        </h4>
        <RoutingBadge routing={routing} />
        {date && (
          <span className={`text-gray-500 ${compact ? 'text-xs' : 'text-sm'}`}>{date}</span>
        )}
      </div>

      <div className="pl-1">
        {hasConnection ? (
          <>
            <TimelineStop
              city={from}
              kind="DEP"
              time={depTime}
              date={date}
              flightNo={flightNo}
              compact={compact}
            />
            <TimelineStop
              city={connectionCity}
              kind="ARR"
              time={connectionArr}
              flightNo={flightNo}
              compact={compact}
            />
            <LayoverRow city={connectionCity} duration={layover} compact={compact} />
            <TimelineStop
              city={connectionCity}
              kind="DEP"
              time={connectionDep}
              flightNo={flightNo2}
              compact={compact}
            />
            <TimelineStop
              city={to}
              kind="ARR"
              time={arrTime}
              flightNo={flightNo2}
              overnight={overnightFinal}
              compact={compact}
              isLast
            />
          </>
        ) : (
          <>
            <TimelineStop
              city={from}
              kind="DEP"
              time={depTime}
              date={date}
              flightNo={flightNo}
              compact={compact}
            />
            <TimelineStop
              city={to}
              kind="ARR"
              time={arrTime}
              flightNo={flightNo}
              overnight={isOvernight(depTime, arrTime)}
              compact={compact}
              isLast
            />
          </>
        )}
      </div>
    </div>
  );
}

export default function FlightItinerary({ block, compact = false }: FlightItineraryProps) {
  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      <ItinerarySection
        title="Outbound"
        routing={block.outbound_routing}
        from={block.departure_city}
        to={block.arrival_city}
        date={block.outbound_date}
        depTime={block.outbound_departure_time}
        arrTime={block.outbound_arrival_time}
        flightNo={block.outbound_flight_no}
        connectionCity={block.connection_city}
        connectionArr={block.connection_arrival_time}
        connectionDep={block.connection_departure_time}
        flightNo2={block.outbound_flight_no_2}
        compact={compact}
      />

      {block.return_date && block.return_flight_no && (
        <ItinerarySection
          title="Return"
          routing={block.return_routing}
          from={block.arrival_city}
          to={block.departure_city}
          date={block.return_date}
          depTime={block.return_departure_time}
          arrTime={block.return_arrival_time}
          flightNo={block.return_flight_no}
          connectionCity={block.return_connection_city}
          connectionArr={block.return_connection_arrival_time}
          connectionDep={block.return_connection_departure_time}
          flightNo2={block.return_flight_no_2}
          compact={compact}
        />
      )}
    </div>
  );
}
