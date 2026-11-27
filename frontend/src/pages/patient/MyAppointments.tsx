import React, { useState } from 'react';
import PanelLayout from '../../components/layout/PanelLayout';
import { Calendar, ClipboardList, CheckCircle, Clock, User, Filter, Search, MapPin, Phone, Flame, AlertCircle, Star, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppointments, Appointment } from '../../context/AppointmentContext';
import { clsx } from 'clsx';
import { format } from 'date-fns';
import AppointmentDetailsModal from '../../components/modals/AppointmentDetailsModal';

export default function MyAppointments() {
  const { user, refreshDoctors } = useAuth();
  const { appointments, getPatientAppointments, updateStatus, rateDoctor } = useAppointments();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedApp, setSelectedApp] = useState<Appointment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [ratingApp, setRatingApp] = useState<Appointment | null>(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);

  // Get patient's appointments
  const myApps = getPatientAppointments(user?.id, user?.name);

  const filteredApps = myApps.filter(app => {
    const matchesSearch =
      app.doctor.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All' || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Confirmed': return 'bg-success-green/10 text-success-green border-success-green/30';
      case 'Pending Review': return 'bg-warning-orange/10 text-warning-orange border-warning-orange/30';
      case 'Cancelled': return 'bg-gray-100 text-gray-500 border-gray-200';
      case 'Completed': return 'bg-blue-50 text-blue-600 border-blue-200';
      default: return 'bg-gray-100 text-gray-500';
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'Emergency': return 'bg-red-500 text-white shadow-xs';
      case 'High': return 'bg-warning-orange text-white';
      case 'Normal': return 'bg-primary text-white';
      case 'Routine': return 'bg-teal-600 text-white';
      default: return 'bg-gray-500 text-white';
    }
  };

  const handleAction = (action: 'confirm' | 'cancel' | 'complete', id: string) => {
    if (action === 'cancel') {
      if (window.confirm('Are you sure you want to cancel this appointment?')) {
        updateStatus(id, 'Cancelled', 'Cancelled by patient.');
        setIsModalOpen(false);
      }
    }
  };

  const openRatingModal = (app: Appointment) => {
    setRatingApp(app);
    setRatingValue(app.doctorRating || 5);
    setReviewText(app.doctorReview || '');
  };

  const handleRatingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingApp) return;
    setIsSubmittingRating(true);
    try {
      await rateDoctor(ratingApp.id, ratingValue, reviewText);
      await refreshDoctors();
      setRatingApp(null);
    } catch (err: any) {
      alert(err.message || 'Failed to submit rating');
    } finally {
      setIsSubmittingRating(false);
    }
  };

  return (
    <PanelLayout role="patient">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-dark mb-1">My Appointments</h1>
            <p className="text-secondary-text">Track and manage your scheduled hospital consultations.</p>
          </div>
          <div className="flex flex-wrap gap-3 w-full md:w-auto">
            {/* Filter by status */}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="bg-white border border-border-gray text-xs font-bold text-dark rounded-xl px-3 py-2 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>

            <div className="flex-1 md:flex-none relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search doctor or dept..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="input-field pl-10 h-[40px] text-xs w-full md:w-64"
              />
            </div>
          </div>
        </div>

        {filteredApps.length === 0 ? (
          <div className="card p-16 text-center space-y-6">
            <div className="bg-medical-cyan w-20 h-20 rounded-full flex items-center justify-center mx-auto text-primary">
              <Calendar className="w-10 h-10" />
            </div>
            <div>
              <h2 className="text-xl font-black text-dark mb-1">No Appointments Found</h2>
              <p className="text-secondary-text max-w-sm mx-auto text-xs">
                You do not have any appointments matching this filter. Schedule a new consultation with our expert team.
              </p>
            </div>
            <button
              onClick={() => window.location.href = '/patient/book-appointment'}
              className="btn-primary"
            >
              Book New Appointment
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredApps.map((app) => {
              const isEmergency = app.priority === 'Emergency' || app.isEmergency;
              const dateObj = new Date(app.date);

              return (
                <div
                  key={app.id}
                  className={clsx(
                    "card group transition-all p-6",
                    isEmergency
                      ? "border-2 border-red-300 bg-red-50/20 hover:border-red-500 shadow-sm"
                      : "hover:border-primary"
                  )}
                >
                  <div className="flex flex-col lg:flex-row justify-between gap-6">
                    <div className="flex items-start gap-4">
                      {/* Date Badge */}
                      <div className={clsx(
                        "w-16 h-16 rounded-2xl flex flex-col items-center justify-center flex-shrink-0 border",
                        isEmergency
                          ? "bg-red-50 border-red-200 text-red-700"
                          : "bg-medical-cyan-light border-border-gray text-primary"
                      )}>
                        <span className="text-[10px] uppercase font-black opacity-75">
                          {format(dateObj, 'MMM')}
                        </span>
                        <span className="text-2xl font-black">{format(dateObj, 'dd')}</span>
                        <span className="text-[8px] uppercase font-bold">{format(dateObj, 'EEE')}</span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-lg font-bold text-dark">{app.doctor}</h3>
                          <span className={clsx(
                            "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border",
                            getStatusBadge(app.status)
                          )}>
                            {app.status}
                          </span>
                          <span className={clsx(
                            "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase flex items-center gap-1",
                            getPriorityBadge(app.priority)
                          )}>
                            {isEmergency && <Flame className="w-3 h-3 fill-current" />}
                            {app.priority} Priority
                          </span>
                        </div>

                        <p className="text-primary text-sm font-semibold">{app.department}</p>

                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-2">
                          <span className="flex items-center gap-1.5 text-xs text-secondary-text">
                            <Clock className="w-4 h-4 text-primary/70" /> {app.time}
                          </span>
                          <span className="flex items-center gap-1.5 text-xs text-secondary-text">
                            <MapPin className="w-4 h-4 text-primary/70" /> MediCare Central Wing, Room 304
                          </span>
                          <span className="flex items-center gap-1.5 text-xs text-secondary-text">
                            <Phone className="w-4 h-4 text-primary/70" /> {app.phone}
                          </span>
                        </div>

                        {app.reason && (
                          <p className="text-xs text-secondary-text italic pt-1 line-clamp-1">
                            "{app.reason}"
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex lg:flex-col justify-end gap-3 lg:min-w-[160px] self-end lg:self-center">
                      {app.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => openRatingModal(app)}
                          className={clsx(
                            "px-4 py-2 rounded-xl text-xs font-bold transition-colors border flex items-center justify-center gap-1.5",
                            app.doctorRating
                              ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                              : "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20"
                          )}
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {app.doctorRating ? `Rated ${app.doctorRating}/5` : 'Rate Doctor'}
                        </button>
                      )}
                      {app.status === 'Pending Review' || app.status === 'Confirmed' ? (
                        <button
                          onClick={() => handleAction('cancel', app.id)}
                          className="px-4 py-2 text-error-red bg-red-50 hover:bg-red-100 rounded-xl text-xs font-bold transition-colors border border-red-100"
                        >
                          Cancel
                        </button>
                      ) : null}
                      <button
                        onClick={() => { setSelectedApp(app); setIsModalOpen(true); }}
                        className="btn-secondary h-[38px] text-xs px-4"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AppointmentDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        appointment={selectedApp}
        role="patient"
        onAction={handleAction}
      />

      {ratingApp && (
        <div className="fixed inset-0 bg-dark/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-200 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-dark">Rate Your Doctor</h2>
                <p className="text-xs text-secondary-text">{ratingApp.doctor} • {ratingApp.department}</p>
              </div>
              <button
                type="button"
                onClick={() => setRatingApp(null)}
                className="p-2 hover:bg-medical-cyan rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-secondary-text" />
              </button>
            </div>

            <form onSubmit={handleRatingSubmit} className="space-y-5">
              <div className="flex flex-col items-center gap-2 py-2">
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingValue(star)}
                      className="p-1.5 rounded-xl hover:scale-110 transition-transform"
                      title={`${star} Star${star > 1 ? 's' : ''}`}
                    >
                      <Star
                        className={clsx(
                          "w-8 h-8",
                          star <= ratingValue ? "text-amber-400 fill-amber-400" : "text-gray-300"
                        )}
                      />
                    </button>
                  ))}
                </div>
                <p className="text-xs font-bold text-primary">
                  {ratingValue} out of 5 Stars
                </p>
              </div>

              <div>
                <label className="label">Feedback / Review (Optional)</label>
                <textarea
                  rows={3}
                  className="input-field py-2 text-xs resize-none"
                  placeholder="Share your experience with the consultation..."
                  value={reviewText}
                  onChange={e => setReviewText(e.target.value)}
                />
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setRatingApp(null)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRating}
                  className="btn-primary flex-1"
                >
                  {isSubmittingRating ? 'Submitting...' : 'Submit Rating'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PanelLayout>
  );
}
