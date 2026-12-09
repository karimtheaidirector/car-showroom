import { Link } from 'react-router-dom';
import CarImage from './CarImage';

export default function CarCard({ car }) {
  return (
    <Link to={`/cars/${car.id}`} className="card car-card">
      <div className="car-media">
        <CarImage car={car} />
        <span className={`status ${car.status}`}>{car.status}</span>
      </div>
      <div className="car-body">
        <h3 className="car-title">{car.brand} {car.model}</h3>
        <p className="car-meta">
          {car.year} · {car.category} · {car.mileage.toLocaleString()} km
        </p>
        <div className="car-footer">
          <span className="car-price">${Number(car.price).toLocaleString()}</span>
          <span className="car-link-hint">View details →</span>
        </div>
      </div>
    </Link>
  );
}
