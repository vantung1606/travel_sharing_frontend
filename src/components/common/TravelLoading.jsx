import React from 'react';
import { Plane } from 'lucide-react';
import './TravelLoading.css';

export function TravelLoading() {
  return (
    <div className="wf-travel-loading" role="status" aria-live="polite" aria-label="Đang tải trang">
      <div className="wf-travel-loader__scene" aria-hidden="true">
        <div className="wf-travel-loader__globe">
          <span className="wf-travel-loader__meridian" />
          <span className="wf-travel-loader__latitude" />
        </div>
        <div className="wf-travel-loader__orbit">
          <span className="wf-travel-loader__plane"><Plane size={17} strokeWidth={2.4} /></span>
        </div>
      </div>
      <p className="wf-travel-loader__label">Đang mở hành trình...</p>
    </div>
  );
}

export default TravelLoading;
