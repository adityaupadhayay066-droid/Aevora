import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Train, Plane, Bus, ArrowRight, ArrowRightLeft, 
  Clock, MapPin, Layers, CheckCircle2, ShieldCheck, Compass 
} from 'lucide-react';
import Container from '../ui/Container';

const previewRoutes = [
  {
    id: 'delhi-manali',
    title: 'Delhi to Manali Himalayan Passage',
    modes: ['Train', 'Coach'],
    duration: '11h 30m',
    distance: '540 km',
    fare: '₹1,450',
    segment1: { from: 'New Delhi (NDLS)', to: 'Chandigarh (CDG)', carrier: 'Shatabdi Express', time: '3h 15m' },
    transfer: { hub: 'Chandigarh Transit Hub', buffer: '45m optimal transfer' },
    segment2: { from: 'Chandigarh', to: 'Manali Mall Road', carrier: 'Himachal Volvo Express', time: '7h 30m' },
    highlight: 'Scenic Beas River valley approach',
  },
  {
    id: 'mumbai-hampi',
    title: 'Mumbai to Hampi Heritage Link',
    modes: ['Train', 'Local Transfer'],
    duration: '13h 15m',
    distance: '750 km',
    fare: '₹1,180',
    segment1: { from: 'Mumbai CSMT', to: 'Hosapete Jn (HPT)', carrier: 'Hampi Express', time: '12h 30m' },
    transfer: { hub: 'Hosapete Junction', buffer: '20m auto/cab connect' },
    segment2: { from: 'Hosapete', to: 'Hampi Bazaar', carrier: 'Tungabhadra Shuttle', time: '25m' },
    highlight: 'Direct railhead to UNESCO boulder ruins',
  },
  {
    id: 'bengaluru-kochi',
    title: 'Bengaluru to Kochi Coastal Corridor',
    modes: ['Train', 'Ferry'],
    duration: '9h 10m',
    distance: '560 km',
    fare: '₹1,320',
    segment1: { from: 'Bengaluru KSR', to: 'Ernakulam South (ERS)', carrier: 'Vande Bharat Express', time: '8h 20m' },
    transfer: { hub: 'Ernakulam Jetty', buffer: '30m walk & board' },
    segment2: { from: 'Ernakulam Jetty', to: 'Fort Kochi', carrier: 'Kochi Water Metro', time: '20m' },
    highlight: 'Modern electric water transit link',
  },
];

export default function RouteExplorerPreview() {
  return (
    <section className="py-20 sm:py-28 bg-[#111A14] relative border-t border-white/6">
      <Container>
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#17221A] border border-white/10 text-xs font-semibold text-[#91B39A] uppercase tracking-wider mb-4">
              <Compass className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span>Multi-Modal Corridors</span>
            </div>
            <h2 className="font-display font-semibold text-2xl sm:text-4xl text-[#F1F3ED] tracking-tight">
              Synchronized Multi-Modal Transfers
            </h2>
            <p className="text-[#A6B1A7] text-base mt-2 max-w-xl font-sans">
              Compare end-to-end combinations of express trains, scenic regional coaches, and local transfers with verified connection buffers.
            </p>
          </div>

          <Link
            to="/explore"
            className="btn-forest px-5 py-2.5 text-xs sm:text-sm font-medium rounded-xl flex items-center gap-2 self-start md:self-auto cursor-pointer"
          >
            <span>Open Full Route Explorer</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Route Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {previewRoutes.map((route) => (
            <div
              key={route.id}
              className="p-6 rounded-2xl bg-[#17221A] border border-white/10 flex flex-col justify-between hover:border-[#91B39A]/40 transition-all duration-300 shadow-lg"
            >
              <div>
                {/* Header */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/8">
                  <span className="text-xs font-semibold text-[#C4A77D] tracking-wide">
                    {route.modes.join(' + ')}
                  </span>
                  <div className="flex items-center gap-3 text-xs text-[#A6B1A7]">
                    <span>{route.duration}</span>
                    <span className="text-[#91B39A] font-semibold">{route.fare}</span>
                  </div>
                </div>

                <h3 className="font-display font-semibold text-lg text-[#F1F3ED] mt-3">
                  {route.title}
                </h3>
                <p className="text-xs text-[#8F9E93] mt-1">{route.highlight}</p>

                {/* Segments Walkthrough */}
                <div className="mt-5 space-y-3">
                  {/* Segment 1 */}
                  <div className="p-3 rounded-xl bg-[#111A14] border border-white/6 text-xs">
                    <div className="flex items-center justify-between text-[#F1F3ED] font-medium">
                      <span>{route.segment1.from}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#C4A77D]" />
                      <span>{route.segment1.to}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#A6B1A7] mt-1.5">
                      <span>{route.segment1.carrier}</span>
                      <span>{route.segment1.time}</span>
                    </div>
                  </div>

                  {/* Transfer Hub */}
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#315B40]/20 border border-[#315B40]/40 text-[11px] text-[#91B39A]">
                    <ArrowRightLeft className="w-3 h-3 text-[#C4A77D]" />
                    <span className="font-medium">{route.transfer.hub}:</span>
                    <span className="text-[#D4DDD6]">{route.transfer.buffer}</span>
                  </div>

                  {/* Segment 2 */}
                  <div className="p-3 rounded-xl bg-[#111A14] border border-white/6 text-xs">
                    <div className="flex items-center justify-between text-[#F1F3ED] font-medium">
                      <span>{route.segment2.from}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#91B39A]" />
                      <span>{route.segment2.to}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#A6B1A7] mt-1.5">
                      <span>{route.segment2.carrier}</span>
                      <span>{route.segment2.time}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Link */}
              <div className="mt-6 pt-4 border-t border-white/8 flex items-center justify-between">
                <span className="text-xs text-[#8F9E93]">{route.distance} total corridor</span>
                <Link
                  to="/explore"
                  className="text-xs font-semibold text-[#91B39A] hover:text-white flex items-center gap-1 transition-colors"
                >
                  <span>View Details</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
