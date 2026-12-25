export class BaseProvider {
  get id() {
    throw new Error('Provider must implement id getter');
  }

  get name() {
    throw new Error('Provider must implement name getter');
  }

  get attribution() {
    return '';
  }

  get capabilities() {
    return {
      ratings: false,
      reviews: false,
      googleMapsUrl: false
    };
  }

  async geocodeLocation(_location, _areaOrPincode, _signal) {
    throw new Error('Provider must implement geocodeLocation');
  }

  async searchBusinesses(_params) {
    throw new Error('Provider must implement searchBusinesses');
  }
}

