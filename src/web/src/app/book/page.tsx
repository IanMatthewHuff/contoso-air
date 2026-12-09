import BookingForm from "@/components/BookingForm";

interface BookPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

const BookPage = async ({ searchParams }: BookPageProps) => {
  const { to } = await searchParams;

  return (
    <div>
      <BookingForm
        initialDestinationCode={typeof to === "string" ? to : undefined}
      />
    </div>
  );
};

export default BookPage;
