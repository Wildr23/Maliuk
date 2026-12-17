import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
} from 'lucide-react';
import { getWeatherDescription } from '../services/weather';

interface WeatherIconProps {
  code: number;
  className?: string;
}

export function WeatherIcon({ code, className = 'w-6 h-6' }: WeatherIconProps) {
  const { icon } = getWeatherDescription(code);

  switch (icon) {
    case 'sun':
      return <Sun className={`${className} text-amber-500`} />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-amber-500`} />;
    case 'cloud':
      return <Cloud className={`${className} text-stone-500`} />;
    case 'fog':
      return <CloudFog className={`${className} text-stone-400`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-500`} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-600`} />;
    case 'snow':
      return <CloudSnow className={`${className} text-indigo-400`} />;
    case 'thunder':
      return <CloudLightning className={`${className} text-violet-600`} />;
  }
}
