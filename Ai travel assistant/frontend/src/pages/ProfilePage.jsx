import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  User, Mail, Phone, ShieldCheck, Calendar, 
  LogOut, Compass, ArrowRight, Sparkles, CheckCircle2 
} from 'lucide-react';
import Container from '../components/ui/Container';
import GlassCard from '../components/ui/GlassCard';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, isAuthenticated, isAdmin, isInitializingAuth, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (isInitializingAuth) {
    return (
      <div className="min-h-[85vh] pt-32 pb-20 flex items-center justify-center bg-[#0B100D]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#C4A77D] border-t-transparent animate-spin" />
          <span className="text-xs font-mono text-[#A6B1A7] uppercase tracking-wider">
            Loading Account Session...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[90vh] pt-28 sm:pt-32 pb-20 bg-[#0B100D] relative">
      <div 
        className="absolute inset-0 bg-cover bg-center opacity-10 pointer-events-none"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2000&q=80')`
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B100D] via-transparent to-[#0B100D]/80 pointer-events-none" />

      <Container className="relative z-10 max-w-4xl mx-auto">
        {!isAuthenticated || !user ? (
          <GlassCard className="p-8 sm:p-12 text-center border border-white/15 bg-[#111A14]/90 backdrop-blur-2xl max-w-md mx-auto shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-[#17221A] border border-white/10 flex items-center justify-center mx-auto mb-5 text-[#C4A77D]">
              <User className="w-7 h-7" />
            </div>
            <h1 className="font-display font-bold text-2xl text-white mb-2">
              Authentication Required
            </h1>
            <p className="text-xs sm:text-sm text-[#A6B1A7] mb-6 leading-relaxed">
              Please log in with your Aveora account to view verified itineraries, session details, and member preferences.
            </p>
            <div className="flex flex-col gap-3">
              <Button to="/login" variant="forest" size="md" className="justify-center">
                <span>Sign In to Your Account</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <Button to="/login?mode=register" variant="ghost" size="md" className="justify-center">
                Create an Account
              </Button>
            </div>
          </GlassCard>
        ) : (
          <div className="space-y-6">
            {/* Profile Header Card */}
            <GlassCard className="p-6 sm:p-8 border border-white/15 bg-[#111A14]/90 backdrop-blur-2xl shadow-2xl">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pb-6 border-b border-white/10">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#315B40] to-[#17221A] border-2 border-[#C4A77D]/50 flex items-center justify-center text-white font-bold text-2xl shadow-lg">
                    {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="font-display font-bold text-2xl text-white">
                        {user.name || 'Member'}
                      </h1>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-[#315B40]/40 text-[#91B39A] border border-[#91B39A]/30">
                        {user.role || 'Member'}
                      </span>
                    </div>
                    <p className="text-xs text-[#A6B1A7] font-mono mt-1">
                      {user.email}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    to="/dashboard/profile"
                    className="px-4 py-2 rounded-[2px] bg-[#C4A77D] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold uppercase tracking-[0.14em] flex items-center gap-2 transition-colors"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Edit Member Dossier</span>
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="px-4 py-2 rounded-[2px] bg-[#142219] hover:bg-[#1b2e22] border border-[#C4A77D]/55 text-[#C4A77D] text-xs font-semibold uppercase tracking-[0.16em] flex items-center gap-2 transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Admin Console</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-4 py-2 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-300 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Log Out</span>
                  </button>
                </div>
              </div>

              {/* Real Account Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-6">
                <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                  <div className="flex items-center gap-2 text-xs text-[#91B39A] uppercase tracking-wider font-mono mb-1">
                    <Mail className="w-3.5 h-3.5 text-[#C4A77D]" />
                    <span>Email Address</span>
                  </div>
                  <p className="text-sm font-medium text-white truncate font-mono">
                    {user.email}
                  </p>
                  <div className="flex items-center gap-1 text-[10px] text-emerald-400 mt-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Verified Account</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                  <div className="flex items-center gap-2 text-xs text-[#91B39A] uppercase tracking-wider font-mono mb-1">
                    <Phone className="w-3.5 h-3.5 text-[#C4A77D]" />
                    <span>Phone Number</span>
                  </div>
                  <p className="text-sm font-medium text-white font-mono">
                    {user.phone || user.phone_number || 'Not provided'}
                  </p>
                  <span className="text-[10px] text-white/50 block mt-1">
                    Direct SMS Transit Alerts
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                  <div className="flex items-center gap-2 text-xs text-[#91B39A] uppercase tracking-wider font-mono mb-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#C4A77D]" />
                    <span>Account Status</span>
                  </div>
                  <p className="text-sm font-medium text-emerald-400 font-mono capitalize">
                    {user.account_status || 'Active'}
                  </p>
                  <span className="text-[10px] text-white/50 block mt-1">
                    Member ID: #{user.id || 'Active'}
                  </span>
                </div>
              </div>
            </GlassCard>

            {/* Quick Actions Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <GlassCard className="p-6 border border-white/10 bg-[#111A14]/75">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2.5 rounded-xl bg-[#17221A] text-[#C4A77D] border border-white/10">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Saved Corridors & Itineraries
                    </h3>
                    <p className="text-xs text-[#A6B1A7]">
                      Access your planned multi-modal routes
                    </p>
                  </div>
                </div>
                <Button to="/book" variant="forest" size="sm" className="w-full justify-center mt-2">
                  <span>Open Journey Planner</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Button>
              </GlassCard>

              <GlassCard className="p-6 border border-white/10 bg-[#111A14]/75">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2.5 rounded-xl bg-[#17221A] text-[#91B39A] border border-white/10">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      AI Travel Concierge
                    </h3>
                    <p className="text-xs text-[#A6B1A7]">
                      Grounded queries with verified IRCTC tables
                    </p>
                  </div>
                </div>
                <Button to="/ai-assistant" variant="ghost" size="sm" className="w-full justify-center mt-2">
                  <span>Chat with Concierge</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Button>
              </GlassCard>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
