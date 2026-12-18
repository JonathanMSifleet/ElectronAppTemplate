import { fireEvent, render, screen } from '@testing-library/react';
import Button, { ButtonSize, ButtonVariant } from './Button';

describe('Button', () => {
  it('renders children and handles clicks', () => {
    const onClick = jest.fn();
    render(<Button onClick={onClick}>Click me</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Click me' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('applies variant, size and className options', () => {
    render(
      <Button variant={ButtonVariant.Primary} size={ButtonSize.Sm} className="custom-class">
        Primary
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Primary' });

    expect(button).toHaveClass('bg-primary');
    expect(button).toHaveClass('text-xs');
    expect(button).toHaveClass('custom-class');
  });

  it('honours a custom button type', () => {
    render(<Button type="submit">Submit</Button>);

    expect(screen.getByRole('button', { name: 'Submit' })).toHaveAttribute('type', 'submit');
  });
});
