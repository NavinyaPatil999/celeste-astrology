import React, { useState, useRef } from 'react';
import type { AuthUser } from '../services/authService';
import { webAuthService } from '../services/authService';
import { apiClient } from '../services/apiClient';

interface ProfileCompletionScreenProps {
  user: AuthUser;
  onComplete: (updatedUser: AuthUser) => void;
}

// Interest categories with sub-options and emojis
const INTEREST_CATEGORIES: Record<string, any> = {
  Sports: {
    emoji: '⚽',
    items: ['🏈 Football', '🏀 Basketball', '🎾 Tennis', '🏏 Cricket', '🏐 Volleyball', '🏃 Running', '🚴 Cycling', '🏊 Swimming', '🏸 Badminton', '🏓 Table Tennis'],
  },
  Creativity: {
    emoji: '🎨',
    items: {
      Art: ['🎨 Painting', '🗿 Sculpture', '📸 Photography', '🖼️ Digital Art', '🎭 Graphic Design'],
      Music: ['🎸 Playing Instruments', '🎤 Singing', '🎵 Music Production', '🎧 DJing', '🎼 Composing'],
      Writing: ['✍️ Blogging', '📝 Poetry', '📖 Novel Writing', '📰 Journalism', '🎬 Screenwriting'],
    },
  },
  Entertainment: {
    emoji: '🎬',
    items: ['🎬 Movies', '📺 TV Shows', '🎮 Gaming', '🍿 Anime', '📚 Comics', '📖 Books', '🎙️ Podcasts'],
  },
  Technology: {
    emoji: '💻',
    items: ['🤖 AI/ML', '🌐 Web Development', '📱 App Development', '🔒 Cybersecurity', '☁️ Cloud Computing', '📊 Data Science'],
  },
  Travel: {
    emoji: '✈️',
    items: ['🧗 Adventure', '🏖️ Beach', '⛰️ Mountains', '🏛️ Cultural Sites', '🛣️ Road Trips', '🌍 International Travel'],
  },
  Food: {
    emoji: '🍳',
    items: ['👨‍🍳 Cooking', '🎂 Baking', '📸 Food Photography', '🍽️ Culinary Exploration', '🍽️ Fine Dining'],
  },
  Fitness: {
    emoji: '💪',
    items: ['🏋️ Gym', '🧘 Yoga', '🤸 Pilates', '💪 CrossFit', '🧘‍♀️ Meditation', '🌟 Wellness'],
  },
  Social: {
    emoji: '🤝',
    items: ['🙌 Volunteering', '✊ Activism', '🤝 Community Service', '👥 Networking', '👫 Making Friends'],
  },
};

export const ProfileCompletionScreen: React.FC<ProfileCompletionScreenProps> = ({
  user,
  onComplete,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [editBio, setEditBio] = useState(user.bio ?? '');
  const [editProfession, setEditProfession] = useState(user.profession ?? '');
  const [dob, setDob] = useState(user.dob ?? '');
  const [gender, setGender] = useState(user.gender ?? '');
  const [education, setEducation] = useState(user.education ?? '');
  const [photos, setPhotos] = useState<string[]>(user.photos ?? []);
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    user.interests ? Object.keys(user.interests) : []
  );
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  // Photo handlers
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const updated: any = await apiClient.upload(`/users/${user.id}/avatar`, formData);
      if (updated?.avatar) {
        const existingPhotos = photos.length > 0 ? photos : [];
        const newPhotos = existingPhotos.includes(updated.avatar)
          ? existingPhotos
          : [...existingPhotos, updated.avatar];
        setPhotos(newPhotos);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to upload photo');
    }
    e.target.value = '';
  };

  const removePhoto = (index: number) => {
    setPhotos(photos.filter((_, i) => i !== index));
  };

  // Interest handlers
  const toggleInterest = (interest: string) => {
    setSelectedInterests(prev =>
      prev.includes(interest)
        ? prev.filter(i => i !== interest)
        : [...prev, interest]
    );
  };

  const removeInterest = (interest: string) => {
    setSelectedInterests(prev => prev.filter(i => i !== interest));
  };

  // Step handlers
  const handleNextStep = () => {
    if (currentStep === 1 && photos.length === 0) {
      alert('Please add at least one photo');
      return;
    }
    if (currentStep < 3) {
      setCurrentStep((currentStep + 1) as 1 | 2 | 3);
    }
  };

  const handleSkip = () => {
    if (currentStep === 2) {
      setCurrentStep(3);
    } else if (currentStep === 3) {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((currentStep - 1) as 1 | 2 | 3);
    }
  };

  const handleComplete = async () => {
    setIsSaving(true);
    try {
      // Convert selected interests to record format
      const interestsRecord: Record<string, number> = {};
      selectedInterests.forEach(interest => {
        interestsRecord[interest] = 5;
      });

      const updatedUser: AuthUser = {
        ...user,
        bio: editBio,
        profession: editProfession,
        dob,
        gender,
        education,
        photos,
        avatar: photos.length > 0 ? photos[0] : user.avatar,
        interests: interestsRecord,
      };
      webAuthService.updateStoredUser(updatedUser);
      const freshUser = webAuthService.getUser();
      if (freshUser) {
        onComplete(freshUser);
      }
    } catch (error) {
      console.error('Error saving profile:', error);
      alert('Failed to save profile');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto flex flex-col">
        {/* Header with Progress */}
        <div className="sticky top-0 bg-white border-b px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Complete Your Profile</h2>
              <p className="text-sm text-gray-500">Step {currentStep} of 3</p>
            </div>
          </div>
          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(currentStep / 3) * 100}%` }}
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 p-6 overflow-y-auto">
          {/* Step 1: Photos */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4">Add Your Photos</h3>
                <p className="text-sm text-gray-600 mb-4">
                  Add at least one photo to continue. Your first photo will be your profile picture.
                </p>

                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleFileChange}
                />

                <div className="grid grid-cols-3 gap-3 mb-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="relative rounded-xl overflow-hidden bg-gray-100 aspect-square"
                    >
                      {photos[i] ? (
                        <>
                          <img src={photos[i]} className="w-full h-full object-cover" alt={`photo-${i}`} />
                          {i === 0 && (
                            <div className="absolute bottom-2 right-2 bg-black text-white px-2 py-1 rounded text-xs font-semibold">
                              main
                            </div>
                          )}
                          <button
                            onClick={() => removePhoto(i)}
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold shadow-md hover:bg-red-600"
                          >
                            ×
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full h-full rounded-xl border-2 border-dashed border-gray-300 hover:border-blue-400 flex items-center justify-center bg-gray-50 hover:bg-blue-50 transition cursor-pointer"
                        >
                          <span className="text-2xl text-gray-400">+</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <p className="text-xs text-gray-500">
                  {photos.length}/6 photos uploaded • {photos.length === 0 && 'Add at least 1 photo to continue'}
                </p>
              </div>
            </div>
          )}

          {/* Step 2: Bio & Personal Info */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4">Tell Us About Yourself</h3>
                <p className="text-sm text-gray-600 mb-6">
                  Share your information to help others get to know you better.
                </p>

                <div className="mb-6">
                  <label className="block text-sm font-bold text-gray-700 mb-2">Bio</label>
                  <textarea
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 h-24 resize-none"
                    placeholder="Tell us about yourself..."
                    maxLength={500}
                  />
                  <p className="text-xs text-gray-500 mt-1">{editBio.length}/500 characters</p>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-bold text-gray-700 mb-2">Profession</label>
                  <input
                    type="text"
                    value={editProfession}
                    onChange={(e) => setEditProfession(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Software Engineer, Designer, etc."
                    maxLength={100}
                  />
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-bold text-gray-700 mb-2">Date of Birth</label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-bold text-gray-700 mb-2">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select your gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Education</label>
                  <select
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select your education level</option>
                    <option value="High School">High School</option>
                    <option value="Associate Degree">Associate Degree</option>
                    <option value="Bachelor Degree">Bachelor Degree</option>
                    <option value="Master Degree">Master Degree</option>
                    <option value="PhD">PhD</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Interests */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4">What Are Your Interests?</h3>
                <p className="text-sm text-gray-600 mb-4">
                  Select your interests to help connect with like-minded people.
                </p>

                {/* Selected Interests Display */}
                {selectedInterests.length > 0 && (
                  <div className="mb-6 bg-blue-50 p-4 rounded-lg">
                    <p className="text-xs font-bold text-gray-600 mb-2">Selected ({selectedInterests.length})</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedInterests.map(interest => (
                        <button
                          key={interest}
                          onClick={() => removeInterest(interest)}
                          className="bg-blue-500 text-white text-xs px-3 py-1 rounded-full hover:bg-blue-600 transition flex items-center gap-1"
                        >
                          {interest} <span>×</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interest Categories */}
                <div className="space-y-3">
                  {Object.entries(INTEREST_CATEGORIES).map(([category, categoryData]) => (
                    <div key={category}>
                      <button
                        onClick={() => setExpandedCategory(expandedCategory === category ? null : category)}
                        className="w-full flex items-center justify-between p-3 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
                      >
                        <span className="font-semibold text-gray-900 flex items-center gap-2">
                          <span className="text-2xl">{categoryData.emoji}</span>
                          {category}
                        </span>
                        <span className="text-gray-600">{expandedCategory === category ? '−' : '+'}</span>
                      </button>

                      {expandedCategory === category && (
                        <div className="bg-gray-50 border border-gray-200 rounded-b-lg p-4">
                          {typeof categoryData.items === 'object' && !Array.isArray(categoryData.items) ? (
                            // Sub-categories (like Creativity)
                            <div className="space-y-3">
                              {Object.entries(categoryData.items).map(([subCategory, subItems]) => (
                                <div key={subCategory}>
                                  <p className="text-xs font-bold text-gray-700 mb-2">{subCategory}</p>
                                  <div className="grid grid-cols-2 gap-2">
                                    {(subItems as string[]).map(item => {
                                      const itemName = item.split(' ').slice(1).join(' ');
                                      return (
                                        <label
                                          key={item}
                                          className="flex items-center space-x-2 cursor-pointer"
                                        >
                                          <input
                                            type="checkbox"
                                            checked={selectedInterests.includes(itemName)}
                                            onChange={() => toggleInterest(itemName)}
                                            className="rounded w-4 h-4 cursor-pointer"
                                          />
                                          <span className="text-sm text-gray-900">{item}</span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            // Direct items (like Sports)
                            <div className="grid grid-cols-2 gap-2">
                              {(categoryData.items as string[]).map(item => {
                                const itemName = item.split(' ').slice(1).join(' ');
                                return (
                                  <label
                                    key={item}
                                    className="flex items-center space-x-2 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={selectedInterests.includes(itemName)}
                                      onChange={() => toggleInterest(itemName)}
                                      className="rounded w-4 h-4 cursor-pointer"
                                    />
                                    <span className="text-sm text-gray-900">{item}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="sticky bottom-0 bg-white border-t px-6 py-4 flex space-x-3">
          {currentStep > 1 && (
            <button
              onClick={handleBack}
              className="flex-1 border border-gray-300 text-gray-700 font-semibold py-3 rounded-xl hover:bg-gray-50 transition-colors"
            >
              Back
            </button>
          )}
          {currentStep === 1 && (
            <button
              onClick={handleNextStep}
              disabled={photos.length === 0}
              className="flex-1 bg-blue-600 text-white font-semibold py-3 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          )}
          {currentStep === 2 && (
            <>
              <button
                onClick={handleSkip}
                className="flex-1 border border-gray-300 text-gray-700 font-semibold py-3 rounded-xl hover:bg-gray-50 transition-colors"
              >
                Skip
              </button>
              <button
                onClick={handleNextStep}
                className="flex-1 bg-blue-600 text-white font-semibold py-3 rounded-xl hover:bg-blue-700 transition-colors"
              >
                Next
              </button>
            </>
          )}
          {currentStep === 3 && (
            <>
              <button
                onClick={handleSkip}
                className="flex-1 border border-gray-300 text-gray-700 font-semibold py-3 rounded-xl hover:bg-gray-50 transition-colors"
              >
                Skip
              </button>
              <button
                onClick={handleComplete}
                disabled={isSaving}
                className="flex-1 bg-blue-600 text-white font-semibold py-3 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? 'Saving...' : 'Complete Profile'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
