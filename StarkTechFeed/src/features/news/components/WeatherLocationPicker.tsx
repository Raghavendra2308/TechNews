import { useEffect, useMemo, useState } from 'react'
import {
  fetchLocationCities,
  fetchLocationCountries,
  fetchLocationStates,
  resolveLocationCoordinates,
  type LocationCountry,
  type ResolvedLocation,
} from '../services/locationCatalog'

type WeatherLocationPickerProps = {
  initialCountryCode?: string
  initialState?: string
  initialCity?: string
  detectingLocation: boolean
  detectionError?: string
  onDetectLocation: () => void
  onClose: () => void
  onSelect: (location: ResolvedLocation) => void
}

export function WeatherLocationPicker({
  initialCountryCode = '',
  initialState = '',
  initialCity = '',
  detectingLocation,
  detectionError,
  onDetectLocation,
  onClose,
  onSelect,
}: WeatherLocationPickerProps) {
  const [countries, setCountries] = useState<LocationCountry[]>([])
  const [selectedCountryCode, setSelectedCountryCode] = useState(initialCountryCode)
  const [states, setStates] = useState<string[]>([])
  const [selectedState, setSelectedState] = useState(initialState)
  const [cities, setCities] = useState<string[]>([])
  const [selectedCity, setSelectedCity] = useState(initialCity)
  const [loadingCountries, setLoadingCountries] = useState(true)
  const [loadingStates, setLoadingStates] = useState(false)
  const [loadingCities, setLoadingCities] = useState(false)
  const [resolvingLocation, setResolvingLocation] = useState(false)
  const [statesLoadedFor, setStatesLoadedFor] = useState('')
  const [error, setError] = useState('')
  const [retryToken, setRetryToken] = useState(0)

  const selectedCountry = useMemo(
    () => countries.find((country) => country.code === selectedCountryCode),
    [countries, selectedCountryCode],
  )

  useEffect(() => {
    const controller = new AbortController()
    setLoadingCountries(true)
    setError('')
    void fetchLocationCountries(controller.signal)
      .then(setCountries)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error
            ? cause.message
            : 'Could not load countries.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCountries(false)
      })
    return () => controller.abort()
  }, [retryToken])

  useEffect(() => {
    if (!selectedCountry) return

    const controller = new AbortController()
    setStates([])
    setCities([])
    setStatesLoadedFor('')
    setLoadingStates(true)
    setLoadingCities(false)
    setError('')

    void fetchLocationStates(selectedCountry.name, controller.signal)
      .then(async (nextStates) => {
        if (controller.signal.aborted) return
        setStates(nextStates)
        if (
          selectedState &&
          !nextStates.some((state) => state === selectedState)
        ) {
          setSelectedState('')
          setSelectedCity('')
        }
        setStatesLoadedFor(selectedCountry.code)
        if (nextStates.length === 0) {
          setLoadingCities(true)
          const nextCities = await fetchLocationCities(
            selectedCountry.name,
            null,
            controller.signal,
          )
          if (!controller.signal.aborted) {
            setCities(nextCities)
            setSelectedCity(
              initialCity && nextCities.includes(initialCity) ? initialCity : '',
            )
          }
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error
            ? cause.message
            : 'Could not load states.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingStates(false)
          setLoadingCities(false)
        }
      })

    return () => controller.abort()
  }, [initialCity, retryToken, selectedCountry])

  useEffect(() => {
    if (
      !selectedCountry ||
      statesLoadedFor !== selectedCountry.code ||
      states.length === 0 ||
      !selectedState
    ) {
      return
    }

    const controller = new AbortController()
    setCities([])
    setLoadingCities(true)
    setError('')
    void fetchLocationCities(
      selectedCountry.name,
      selectedState,
      controller.signal,
    )
      .then((nextCities) => {
        if (!controller.signal.aborted) {
          setCities(nextCities)
          if (initialCity && nextCities.includes(initialCity)) {
            setSelectedCity(initialCity)
          } else {
            setSelectedCity('')
          }
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error
            ? cause.message
            : 'Could not load cities.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCities(false)
      })

    return () => controller.abort()
  }, [
    initialCity,
    retryToken,
    selectedCountry,
    selectedState,
    states,
    statesLoadedFor,
  ])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const chooseLocation = async () => {
    if (!selectedCountry || !selectedCity) return
    setResolvingLocation(true)
    setError('')
    try {
      const location = await resolveLocationCoordinates(
        selectedCity,
        selectedState,
        selectedCountry.name,
        selectedCountry.code,
      )
      onSelect(location)
    } catch (cause) {
      setError(cause instanceof Error
        ? cause.message
        : 'Could not resolve the selected location.')
    } finally {
      setResolvingLocation(false)
    }
  }

  const isStateRequired = states.length > 0
  const canChooseLocation =
    !!selectedCountry &&
    !!selectedCity &&
    cities.includes(selectedCity) &&
    (!isStateRequired || !!selectedState) &&
    (!isStateRequired || states.includes(selectedState)) &&
    !loadingCountries &&
    !loadingStates &&
    !loadingCities &&
    !resolvingLocation

  return (
    <div
      className="weather-location-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="weather-location-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="weather-location-title"
      >
        <div className="weather-location-heading">
          <div>
            <p className="weather-location-eyebrow">WEATHER SETTINGS</p>
            <h2 id="weather-location-title">Choose your location</h2>
          </div>
          <button
            type="button"
            className="weather-location-close"
            onClick={onClose}
            aria-label="Close location picker"
          >
            ×
          </button>
        </div>

        <button
          type="button"
          className="weather-location-detect"
          onClick={onDetectLocation}
          disabled={detectingLocation}
        >
          {detectingLocation ? 'Finding your location…' : 'Use my current location'}
        </button>
        {detectionError && (
          <p className="weather-location-error" role="alert">
            {detectionError}
          </p>
        )}

        <div className="weather-location-divider">
          <span>or choose from the lists</span>
        </div>

        <label className="weather-location-field">
          <span>Country</span>
          <select
            value={selectedCountryCode}
            onChange={(event) => {
              setSelectedCountryCode(event.currentTarget.value)
              setSelectedState('')
              setSelectedCity('')
              setStates([])
              setCities([])
            }}
            disabled={loadingCountries || countries.length === 0}
          >
            <option value="">
              {loadingCountries ? 'Loading countries…' : 'Select a country'}
            </option>
            {countries.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </select>
        </label>

        {selectedCountry && (
          <>
            {loadingStates ? (
              <p className="weather-location-hint" role="status">
                Loading states or provinces…
              </p>
            ) : states.length > 0 ? (
              <label className="weather-location-field">
                <span>State / Province</span>
                <select
                  value={selectedState}
                  onChange={(event) => {
                    setSelectedState(event.currentTarget.value)
                    setSelectedCity('')
                  }}
                >
                  <option value="">Select a state or province</option>
                  {states.map((state) => (
                    <option key={state} value={state}>{state}</option>
                  ))}
                </select>
              </label>
            ) : null}

            {(!isStateRequired || selectedState) && (
              <label className="weather-location-field">
                <span>City / Town</span>
                <select
                  value={selectedCity}
                  onChange={(event) => setSelectedCity(event.currentTarget.value)}
                  disabled={loadingStates || loadingCities || cities.length === 0}
                >
                  <option value="">
                    {loadingCities ? 'Loading cities…' : 'Select a city or town'}
                  </option>
                  {cities.map((city) => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}

        {error && (
          <div className="weather-location-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setRetryToken((value) => value + 1)}
            >
              Retry
            </button>
          </div>
        )}

        <div className="weather-location-actions">
          <button
            type="button"
            className="weather-location-cancel"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="weather-location-confirm"
            onClick={() => void chooseLocation()}
            disabled={!canChooseLocation}
          >
            {resolvingLocation ? 'Finding city…' : 'Use this location'}
          </button>
        </div>
      </section>
    </div>
  )
}
