export interface PackageOption {
  id: number;
  name: string;
  price: number;
  description: string;
}

export interface Order {
  id: number;
  customerEmail: string;
  agentName: string;
  selectedPackage: PackageOption;
}
